//! Jira REST client: đăng nhập (PAT), đọc project / board / sprint (Agile), issue, worklog;
//! ghi worklog, tạo sub-task, đổi trạng thái (transitions).

use crate::model::*;
use crate::util::{jira_estimate, jira_started, now_local};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

pub const TOKEN_ERROR: &str =
    "Jira từ chối token (401). Token có thể đã hết hạn — tạo token mới rồi dán lại.";

#[derive(Debug, Clone)]
pub struct JiraError {
    pub message: String,
}

impl std::fmt::Display for JiraError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.message)
    }
}

#[derive(Clone)]
pub struct Jira {
    pub base: String,
    pub token: String,
    pub client: reqwest::Client,
}

pub fn friendly_net(e: &reqwest::Error) -> String {
    if e.is_connect() {
        "không kết nối được (kiểm tra mạng hoặc địa chỉ Jira)".into()
    } else if e.is_timeout() {
        "hết thời gian chờ phản hồi".into()
    } else {
        e.to_string()
    }
}

impl Jira {
    pub fn new(base: &str, token: &str, insecure: bool) -> Result<Self, String> {
        let client = reqwest::Client::builder()
            .danger_accept_invalid_certs(insecure)
            .timeout(std::time::Duration::from_secs(45))
            .connect_timeout(std::time::Duration::from_secs(15))
            .user_agent("JiraDesktop/0.1")
            .build()
            .map_err(|e| format!("Không tạo được HTTP client: {e}"))?;
        Ok(Self {
            base: base.trim().trim_end_matches('/').to_string(),
            token: token.to_string(),
            client,
        })
    }

    async fn req(
        &self,
        method: reqwest::Method,
        path: &str,
        query: &[(&str, String)],
        body: Option<&Value>,
    ) -> Result<Value, JiraError> {
        let url = format!("{}{}", self.base, path);
        let mut rb = self
            .client
            .request(method.clone(), &url)
            .bearer_auth(&self.token)
            .header("Accept", "application/json");
        if !query.is_empty() {
            rb = rb.query(query);
        }
        if let Some(b) = body {
            rb = rb.json(b);
        }
        let resp = rb.send().await.map_err(|e| JiraError {
            message: format!("Không kết nối được tới Jira: {}", friendly_net(&e)),
        })?;
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if status.is_success() {
            if text.trim().is_empty() {
                return Ok(Value::Null);
            }
            return serde_json::from_str(&text).map_err(|e| JiraError {
                message: format!("Jira trả dữ liệu không đọc được: {e}"),
            });
        }
        let code = status.as_u16();
        let mut msg = if code == 403 {
            "Jira từ chối quyền (403) — tài khoản thiếu quyền với thao tác này.".to_string()
        } else if code == 404 {
            "Không tìm thấy trên Jira (404).".to_string()
        } else {
            format!("Jira báo lỗi {code}.")
        };
        if let Ok(v) = serde_json::from_str::<Value>(&text) {
            let m = v
                .get("errorMessages")
                .and_then(|x| x.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|x| x.as_str())
                        .collect::<Vec<_>>()
                        .join("; ")
                })
                .unwrap_or_default();
            let em = v
                .get("errors")
                .and_then(|x| x.as_object())
                .map(|o| {
                    o.iter()
                        .map(|(k, val)| format!("{k}: {}", val.as_str().unwrap_or("")))
                        .collect::<Vec<_>>()
                        .join("; ")
                })
                .unwrap_or_default();
            let detail = [m, em]
                .into_iter()
                .filter(|s| !s.is_empty())
                .collect::<Vec<_>>()
                .join(" · ");
            if !detail.is_empty() {
                msg = format!("{msg} {detail}");
            }
        }
        if code == 401 {
            msg = TOKEN_ERROR.to_string();
        }
        Err(JiraError { message: msg })
    }

    async fn get(&self, path: &str, query: &[(&str, String)]) -> Result<Value, JiraError> {
        self.req(reqwest::Method::GET, path, query, None).await
    }

    pub async fn myself(&self) -> Result<User, JiraError> {
        let v = self.get("/rest/api/2/myself", &[]).await?;
        let name = str_of(&v, "displayName")
            .or_else(|| str_of(&v, "name"))
            .unwrap_or_else(|| "Người dùng Jira".into());
        let mut u = User {
            initials: String::new(),
            name,
            email: str_of(&v, "emailAddress").unwrap_or_default(),
            account_id: str_of(&v, "accountId"),
            key: str_of(&v, "key"),
        };
        u.initials = crate::util::initials(&u.name);
        Ok(u)
    }
}

pub fn str_of(v: &Value, key: &str) -> Option<String> {
    v.get(key).and_then(|x| x.as_str()).map(|s| s.to_string())
}

fn status_category_key(v: &Value) -> String {
    v.pointer("/statusCategory/key")
        .and_then(|x| x.as_str())
        .or_else(|| v.pointer("/statusCategory/name").and_then(|x| x.as_str()).map(|_| ""))
        .unwrap_or("")
        .to_string()
}

/// Quy đổi trạng thái Jira về 4 cột cố định của app.
pub fn map_status(name: &str, category: &str) -> String {
    match category {
        "done" => "done".into(),
        "new" => "todo".into(),
        _ => {
            let l = name.to_lowercase();
            if l.contains("chờ")
                || l.contains("wait")
                || l.contains("hold")
                || l.contains("block")
                || l.contains("pending")
                || l.contains("review")
            {
                "waiting".into()
            } else {
                "doing".into()
            }
        }
    }
}

fn parse_sprint_id(v: &Value) -> Option<i64> {
    // fields[sprint_field] có thể là object hoặc mảng các sprint.
    if v.is_array() {
        for item in v.as_array().unwrap_or(&Vec::new()) {
            if let Some(id) = parse_sprint_id(item) {
                return Some(id);
            }
        }
        return None;
    }
    v.get("id").and_then(|x| x.as_i64()).or_else(|| {
        v.get("id")
            .and_then(|x| x.as_str())
            .and_then(|s| s.parse().ok())
    })
}

fn author_matches(author: &Value, me: &User) -> bool {
    fn cmp_opt(mine: &Option<String>, author: &Value, key: &str) -> Option<bool> {
        match mine {
            Some(m) if !m.is_empty() => author
                .get(key)
                .and_then(|x| x.as_str())
                .map(|x| x.eq_ignore_ascii_case(m)),
            _ => None,
        }
    }
    let name = Some(me.name.clone());
    let email = Some(me.email.clone());
    cmp_opt(&me.account_id, author, "accountId")
        .or_else(|| cmp_opt(&me.key, author, "key"))
        .or_else(|| cmp_opt(&name, author, "displayName"))
        .or_else(|| cmp_opt(&name, author, "name"))
        .or_else(|| cmp_opt(&email, author, "emailAddress"))
        .unwrap_or(true)
}

fn date_prefix(s: &str) -> String {
    s.get(0..10).unwrap_or("").to_string()
}

fn hhmm_prefix(s: &str) -> String {
    s.get(11..16).unwrap_or("00:00").to_string()
}

/// Dữ liệu trả về sau một lần đồng bộ Jira.
pub struct SyncOutput {
    pub dataset: Dataset,
    pub synced_at: String,
    pub board: Board,
    /// Project mặc định gợi ý (project của board scrum đầu tiên, hoặc project đầu tiên).
    pub project_hint: String,
}

pub async fn sync_all(jira: &Jira, me: &User, settings: &Settings) -> Result<SyncOutput, String> {
    // 1. Projects
    let projects_v = jira
        .get("/rest/api/2/project", &[])
        .await
        .map_err(|e| e.message)?;
    let mut projects: Vec<Project> = Vec::new();
    for p in projects_v.as_array().cloned().unwrap_or_default() {
        if let Some(key) = str_of(&p, "key") {
            projects.push(Project {
                key,
                name: str_of(&p, "name").unwrap_or_default(),
            });
        }
    }
    if projects.is_empty() {
        return Err("Tài khoản Jira không thấy project nào.".into());
    }

    // 2. Boards & sprints (Agile REST). Chỉ project có board scrum mới lấy được sprint.
    let mut boards: Vec<(String, u64, String)> = Vec::new(); // (project, id, name)
    for p in &projects {
        let v = match jira
            .get(
                "/rest/agile/1.0/board",
                &[("projectKeyOrId", p.key.clone()), ("maxResults", "50".into())],
            )
            .await
        {
            Ok(v) => v,
            Err(_) => continue,
        };
        for b in v
            .get("values")
            .and_then(|x| x.as_array())
            .cloned()
            .unwrap_or_default()
        {
            let btype = str_of(&b, "type").unwrap_or_default().to_lowercase();
            if !btype.is_empty() && btype != "scrum" {
                continue;
            }
            if let Some(id) = b.get("id").and_then(|x| x.as_u64()) {
                let name = str_of(&b, "name").unwrap_or_default();
                boards.push((p.key.clone(), id, name));
            }
        }
    }

    let mut sprints: Vec<Sprint> = Vec::new();
    let mut seen_sprints: HashSet<i64> = HashSet::new();
    for (project_key, board_id, _) in &boards {
        let v = match jira
            .get(
                &format!("/rest/agile/1.0/board/{board_id}/sprint"),
                &[
                    ("state", "active,future,closed".into()),
                    ("maxResults", "100".into()),
                ],
            )
            .await
        {
            Ok(v) => v,
            Err(_) => continue,
        };
        for s in v
            .get("values")
            .and_then(|x| x.as_array())
            .cloned()
            .unwrap_or_default()
        {
            let id = match s.get("id").and_then(|x| x.as_i64()) {
                Some(id) => id,
                None => continue,
            };
            if !seen_sprints.insert(id) {
                continue;
            }
            let start = str_of(&s, "startDate").map(|x| date_prefix(&x)).unwrap_or_default();
            let end = str_of(&s, "endDate")
                .map(|x| date_prefix(&x))
                .or_else(|| str_of(&s, "completeDate").map(|x| date_prefix(&x)))
                .unwrap_or_default();
            if start.is_empty() || end.is_empty() {
                continue; // sprint chưa có ngày bắt đầu/kết thúc thì bỏ qua
            }
            sprints.push(Sprint {
                id,
                project: project_key.clone(),
                name: str_of(&s, "name").unwrap_or_else(|| format!("Sprint {id}")),
                start,
                end,
                state: str_of(&s, "state").unwrap_or_else(|| "future".into()),
            });
        }
    }
    sprints.sort_by(|a, b| a.start.cmp(&b.start).then(a.id.cmp(&b.id)));

    // Board của project mặc định (cho phần Cài đặt)
    let default_project = if projects.iter().any(|p| p.key == settings.default_project) {
        settings.default_project.clone()
    } else {
        boards
            .first()
            .map(|b| b.0.clone())
            .unwrap_or_else(|| projects[0].key.clone())
    };
    let board = boards
        .iter()
        .find(|b| b.0 == default_project)
        .map(|b| Board {
            id: b.1,
            name: b.2.clone(),
        })
        .unwrap_or_default();

    // 3. Field id của Sprint
    let sprint_field = match jira.get("/rest/api/2/field", &[]).await {
        Ok(v) => v
            .as_array()
            .and_then(|arr| {
                arr.iter().find_map(|f| {
                    let name = str_of(f, "name").unwrap_or_default().to_lowercase();
                    let custom = f
                        .pointer("/schema/custom")
                        .and_then(|x| x.as_str())
                        .unwrap_or("")
                        .to_lowercase();
                    if name == "sprint" || custom.ends_with("gh-sprint") {
                        str_of(f, "id")
                    } else {
                        None
                    }
                })
            })
            .unwrap_or_else(|| "sprint".to_string()),
        Err(_) => "sprint".to_string(),
    };

    // 4. Issues: project có board scrum (nếu có), không thì tối đa 10 project đầu.
    let scrum_projects: Vec<String> = boards.iter().map(|b| b.0.clone()).collect();
    let mut search_projects: Vec<String> = if scrum_projects.is_empty() {
        projects.iter().take(10).map(|p| p.key.clone()).collect()
    } else {
        scrum_projects
    };
    search_projects.dedup();
    let in_list = search_projects
        .iter()
        .map(|k| format!("\"{k}\""))
        .collect::<Vec<_>>()
        .join(",");
    let jql = format!("project in ({in_list}) ORDER BY updated DESC");
    let fields = format!(
        "summary,status,timeoriginalestimate,timeestimate,timespent,parent,issuetype,worklog,{sprint_field}"
    );
    let search_v = jira
        .get(
            "/rest/api/2/search",
            &[
                ("jql", jql),
                ("fields", fields),
                ("maxResults", "400".into()),
            ],
        )
        .await
        .map_err(|e| e.message)?;

    let mut issues: Vec<Issue> = Vec::new();
    let mut subtasks: Vec<Subtask> = Vec::new();
    let mut worklog_totals: Vec<(String, i64)> = Vec::new(); // (key, total)
    let mut parent_of: HashMap<String, String> = HashMap::new();
    let mut sprint_of_sub: HashMap<String, Option<i64>> = HashMap::new();
    let empty: Vec<Value> = Vec::new();

    for it in search_v
        .get("issues")
        .and_then(|x| x.as_array())
        .cloned()
        .unwrap_or(empty)
    {
        let key = match str_of(&it, "key") {
            Some(k) => k,
            None => continue,
        };
        let f = it.get("fields").cloned().unwrap_or(Value::Null);
        let summary = str_of(&f, "summary").unwrap_or_default();
        let status_name = f
            .pointer("/status/name")
            .and_then(|x| x.as_str())
            .unwrap_or("Cần làm")
            .to_string();
        let category = f
            .pointer("/status/statusCategory/key")
            .and_then(|x| x.as_str())
            .unwrap_or("new");
        let _ = status_category_key(&f);
        let mapped = map_status(&status_name, category);
        let is_sub = f
            .pointer("/issuetype/subtask")
            .and_then(|x| x.as_bool())
            .unwrap_or(false)
            || f.get("parent").map(|p| !p.is_null()).unwrap_or(false) && key.split('-').count() > 2;
        let est_secs = f
            .get("timeoriginalestimate")
            .and_then(|x| x.as_f64())
            .or_else(|| f.get("timeestimate").and_then(|x| x.as_f64()))
            .unwrap_or(0.0);
        let est_hours = (est_secs / 3600.0 * 100.0).round() / 100.0;
        let sprint_id = parse_sprint_id(f.get(&sprint_field).unwrap_or(&Value::Null))
            .or_else(|| parse_sprint_id(f.get("sprint").unwrap_or(&Value::Null)))
            .filter(|id| sprints.iter().any(|s| s.id == *id));
        let wl_total = f
            .pointer("/worklog/total")
            .and_then(|x| x.as_i64())
            .unwrap_or(0);
        if wl_total > 0 {
            worklog_totals.push((key.clone(), wl_total));
        }
        if is_sub {
            if let Some(parent) = str_of(&f, "parent") {
                parent_of.insert(key.clone(), parent);
            } else if let Some(parent_key) = f.pointer("/parent/key").and_then(|x| x.as_str()) {
                parent_of.insert(key.clone(), parent_key.to_string());
            }
            sprint_of_sub.insert(key.clone(), sprint_id);
            subtasks.push(Subtask {
                key,
                parent: String::new(),
                summary,
                estimate: est_hours,
                status: mapped,
                jira_status: status_name,
            });
        } else {
            issues.push(Issue {
                key,
                summary,
                status: mapped,
                sprint: sprint_id,
                estimate: est_hours,
                jira_status: status_name,
            });
        }
    }

    // Gán parent + sprint cho subtask (sprint theo task cha).
    for s in subtasks.iter_mut() {
        if let Some(p) = parent_of.get(&s.key) {
            s.parent = p.clone();
        }
        if let Some(parent) = issues.iter().find(|i| i.key == s.parent) {
            if s.status.is_empty() {
                s.status = parent.status.clone();
            }
        }
        s.jira_status = s.jira_status.clone();
    }
    let _ = sprint_of_sub;

    // 5. Worklogs của từng issue (lọc theo người dùng hiện tại)
    let mut worklogs: Vec<Worklog> = Vec::new();
    let keys_with_wl: Vec<String> = worklog_totals.into_iter().map(|(k, _)| k).collect();
    if !keys_with_wl.is_empty() {
        let mut set = tokio::task::JoinSet::new();
        let mut idx = 0usize;
        let max_par = 6usize;
        loop {
            while idx < keys_with_wl.len() && set.len() < max_par {
                let j = jira.clone();
                let me2 = me.clone();
                let key = keys_with_wl[idx].clone();
                idx += 1;
                set.spawn(async move { (key.clone(), fetch_issue_worklogs(&j, &key, &me2).await) });
            }
            match set.join_next().await {
                Some(Ok((_, list))) => worklogs.extend(list),
                Some(Err(_)) => {}
                None => break,
            }
        }
    }
    worklogs.sort_by(|a, b| (a.date.clone() + &a.started).cmp(&(b.date.clone() + &b.started)));

    let now = now_local();
    let synced_at = format!("{:02}:{:02}", now.hour(), now.minute());

    let project_hint = if projects.iter().any(|p| p.key == default_project) {
        default_project
    } else {
        projects.first().map(|p| p.key.clone()).unwrap_or_default()
    };

    Ok(SyncOutput {
        dataset: Dataset {
            projects,
            sprints,
            issues,
            subtasks,
            worklogs,
            holidays: Vec::new(),
        },
        synced_at,
        board,
        project_hint,
    })
}

async fn fetch_issue_worklogs(jira: &Jira, key: &str, me: &User) -> Vec<Worklog> {
    let v = match jira
        .get(
            &format!("/rest/api/2/issue/{key}/worklog"),
            &[("maxResults", "1000".into())],
        )
        .await
    {
        Ok(v) => v,
        Err(_) => return Vec::new(),
    };
    let mut out = Vec::new();
    for w in v
        .get("worklogs")
        .and_then(|x| x.as_array())
        .cloned()
        .unwrap_or_default()
    {
        let author = w.get("author").cloned().unwrap_or(Value::Null);
        if !author_matches(&author, me) {
            continue;
        }
        let id = match w.get("id") {
            Some(x) => x
                .as_str()
                .map(|s| s.to_string())
                .unwrap_or_else(|| x.to_string()),
            None => continue,
        };
        let started = str_of(&w, "started").unwrap_or_default();
        let seconds = w.get("timeSpentSeconds").and_then(|x| x.as_i64()).unwrap_or(0);
        let comment = str_of(&w, "comment").unwrap_or_default();
        out.push(Worklog {
            id,
            date: date_prefix(&started),
            started: hhmm_prefix(&started),
            issue: key.to_string(),
            seconds,
            comment,
        });
    }
    out
}

/// Tìm id loại issue sub-task trong project.
async fn subtask_issue_type(jira: &Jira, project: &str) -> Result<String, JiraError> {
    // API cũ (Server/DC + Cloud v2)
    if let Ok(v) = jira
        .get(
            "/rest/api/2/issue/createmeta",
            &[
                ("projectKeys", project.to_string()),
                ("expand", "projects.issuetypes".into()),
            ],
        )
        .await
    {
        if let Some(types) = v
            .pointer("/projects/0/issuetypes")
            .and_then(|x| x.as_array())
        {
            if let Some(t) = types
                .iter()
                .find(|t| t.get("subtask").and_then(|x| x.as_bool()).unwrap_or(false))
            {
                if let Some(id) = str_of(t, "id") {
                    return Ok(id);
                }
            }
        }
    }
    // API mới
    if let Ok(v) = jira
        .get(
            &format!("/rest/api/2/issue/createmeta/{project}/issuetypes"),
            &[],
        )
        .await
    {
        let arr = v
            .get("values")
            .and_then(|x| x.as_array())
            .cloned()
            .or_else(|| v.as_array().cloned())
            .unwrap_or_default();
        if let Some(t) = arr
            .iter()
            .find(|t| t.get("subtask").and_then(|x| x.as_bool()).unwrap_or(false))
        {
            if let Some(id) = str_of(t, "id") {
                return Ok(id);
            }
        }
    }
    Err(JiraError {
        message: format!("Không tìm thấy loại issue sub-task trong project {project} trên Jira."),
    })
}

pub async fn create_subtask(
    jira: &Jira,
    parent: &str,
    summary: &str,
    estimate_seconds: i64,
) -> Result<String, JiraError> {
    let project = parent.split('-').next().unwrap_or("").to_string();
    let itype = subtask_issue_type(jira, &project).await?;
    let mut fields = serde_json::Map::new();
    fields.insert("project".into(), json!({ "key": project }));
    fields.insert("parent".into(), json!({ "key": parent }));
    fields.insert("issuetype".into(), json!({ "id": itype }));
    fields.insert("summary".into(), json!(summary));
    if estimate_seconds > 0 {
        fields.insert(
            "timetracking".into(),
            json!({ "originalEstimate": jira_estimate(estimate_seconds) }),
        );
    }
    let v = jira
        .req(
            reqwest::Method::POST,
            "/rest/api/2/issue",
            &[],
            Some(&json!({ "fields": fields })),
        )
        .await?;
    str_of(&v, "key").ok_or(JiraError {
        message: "Jira không trả về mã issue mới.".into(),
    })
}

pub async fn delete_issue(jira: &Jira, key: &str) -> Result<(), JiraError> {
    jira.req(
        reqwest::Method::DELETE,
        &format!("/rest/api/2/issue/{key}"),
        &[],
        None,
    )
    .await
    .map(|_| ())
}

pub async fn add_worklog(
    jira: &Jira,
    issue: &str,
    date: &str,
    started: &str,
    seconds: i64,
    comment: &str,
) -> Result<String, JiraError> {
    let body = json!({
        "timeSpentSeconds": seconds,
        "started": jira_started(date, started),
        "comment": comment,
    });
    let v = jira
        .req(
            reqwest::Method::POST,
            &format!("/rest/api/2/issue/{issue}/worklog"),
            &[],
            Some(&body),
        )
        .await?;
    let id = v
        .get("id")
        .map(|x| x.as_str().map(|s| s.to_string()).unwrap_or_else(|| x.to_string()))
        .unwrap_or_else(|| crate::util::gen_id("j"));
    Ok(id)
}

pub async fn update_worklog(
    jira: &Jira,
    issue: &str,
    id: &str,
    date: &str,
    started: &str,
    seconds: i64,
    comment: &str,
) -> Result<(), JiraError> {
    let body = json!({
        "timeSpentSeconds": seconds,
        "started": jira_started(date, started),
        "comment": comment,
    });
    jira.req(
        reqwest::Method::PUT,
        &format!("/rest/api/2/issue/{issue}/worklog/{id}"),
        &[],
        Some(&body),
    )
    .await
    .map(|_| ())
}

pub async fn delete_worklog(jira: &Jira, issue: &str, id: &str) -> Result<(), JiraError> {
    jira.req(
        reqwest::Method::DELETE,
        &format!("/rest/api/2/issue/{issue}/worklog/{id}"),
        &[],
        None,
    )
    .await
    .map(|_| ())
}

/// Đổi trạng thái issue trên Jira; trả về tên trạng thái Jira mới.
pub async fn set_status(jira: &Jira, key: &str, target: &str) -> Result<String, JiraError> {
    let v = jira
        .get(&format!("/rest/api/2/issue/{key}/transitions"), &[])
        .await?;
    let transitions = v
        .get("transitions")
        .and_then(|x| x.as_array())
        .cloned()
        .unwrap_or_default();
    if transitions.is_empty() {
        return Err(JiraError {
            message: format!("Issue {key} không có transition nào khả dụng trên Jira."),
        });
    }
    let mut idx: Option<usize> = None;
    // 1) khớp theo nhóm trạng thái (statusCategory)
    for (i, t) in transitions.iter().enumerate() {
        let to = t.get("to").cloned().unwrap_or(Value::Null);
        let cat = to
            .pointer("/statusCategory/key")
            .and_then(|x| x.as_str())
            .unwrap_or("");
        let name = str_of(&to, "name").unwrap_or_default().to_lowercase();
        let is_wait = name.contains("chờ")
            || name.contains("wait")
            || name.contains("hold")
            || name.contains("block")
            || name.contains("pending")
            || name.contains("review");
        let ok = match target {
            "done" => cat == "done",
            "todo" => cat == "new",
            "doing" => cat == "indeterminate" && !is_wait,
            "waiting" => cat == "indeterminate" && is_wait,
            _ => false,
        };
        if ok {
            idx = Some(i);
            break;
        }
    }
    // 2) fallback: đang chờ mà không có cột chờ riêng → lấy transition in-progress đầu tiên
    if idx.is_none() && target == "waiting" {
        for (i, t) in transitions.iter().enumerate() {
            let to = t.get("to").cloned().unwrap_or(Value::Null);
            let cat = to
                .pointer("/statusCategory/key")
                .and_then(|x| x.as_str())
                .unwrap_or("");
            if cat == "indeterminate" {
                idx = Some(i);
                break;
            }
        }
    }
    let idx = idx.ok_or(JiraError {
        message: format!(
            "Không tìm thấy trạng thái phù hợp để chuyển {key} sang {} trên Jira.",
            match target {
                "done" => "Xong",
                "todo" => "Cần làm",
                "doing" => "Đang làm",
                "waiting" => "Đang chờ",
                _ => target,
            }
        ),
    })?;
    let t = &transitions[idx];
    let tid = t
        .get("id")
        .map(|x| x.as_str().map(|s| s.to_string()).unwrap_or_else(|| x.to_string()))
        .unwrap_or_default();
    let new_name = t
        .pointer("/to/name")
        .and_then(|x| x.as_str())
        .unwrap_or(target)
        .to_string();
    jira.req(
        reqwest::Method::POST,
        &format!("/rest/api/2/issue/{key}/transitions"),
        &[],
        Some(&json!({ "transition": { "id": tid } })),
    )
    .await?;
    Ok(new_name)
}



