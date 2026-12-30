//! Trạng thái ứng dụng: lưu trữ (config JSON + token mã hoá DPAPI), phiên đăng nhập,
//! các thao tác nghiệp vụ dùng chung cho chế độ Demo và Jira, hẹn giờ nhắc log.

use crate::demo;
use crate::dpapi;
use crate::jira::{self, Jira};
use crate::model::*;
use crate::util::*;
use std::path::PathBuf;
use std::sync::Mutex;
use time::OffsetDateTime;

pub struct AppState {
    pub inner: Mutex<Inner>,
    pub dir: PathBuf,
}

pub struct Inner {
    pub config: StoreConfig,
    pub token: String,
    pub reminder_guard: Option<ReminderGuard>,
}

#[derive(Clone, Debug)]
pub struct ReminderGuard {
    pub next_at: Option<OffsetDateTime>,
    pub last_fired: Option<OffsetDateTime>,
}

impl Inner {
    pub fn is_logged_in(&self) -> bool {
        self.config.session.mode.is_some()
    }

    pub fn is_demo(&self) -> bool {
        self.config.session.mode.as_deref() == Some("demo")
    }

    pub fn current(&self) -> Option<&ModeState> {
        let key = self.config.session.mode.clone()?;
        self.config.saved.get(&key)
    }

    pub fn current_mut(&mut self) -> Option<&mut ModeState> {
        let key = self.config.session.mode.clone()?;
        self.config.saved.get_mut(&key)
    }
}

impl AppState {
    pub fn new(dir: PathBuf) -> Self {
        let mut inner = Inner {
            config: StoreConfig::default(),
            token: String::new(),
            reminder_guard: None,
        };
        let cfg_path = dir.join("config.json");
        if let Ok(text) = std::fs::read_to_string(&cfg_path) {
            if let Ok(cfg) = serde_json::from_str::<StoreConfig>(&text) {
                inner.config = cfg;
            }
        }
        let tok_path = dir.join("token.bin");
        if let Ok(bytes) = std::fs::read(&tok_path) {
            if let Some(plain) = dpapi::unprotect(&bytes) {
                inner.token = String::from_utf8_lossy(&plain).to_string();
            }
        }
        ensure_demo(&mut inner);
        AppState {
            inner: Mutex::new(inner),
            dir,
        }
    }
}

/// Bảo đảm dữ liệu demo tồn tại và luôn neo quanh ngày hôm nay.
fn ensure_demo(inner: &mut Inner) {
    let today = today_str();
    let need_fresh = match inner.config.saved.get("demo") {
        None => true,
        Some(m) => m.demo_date.as_str() < today.as_str(),
    };
    if need_fresh {
        let prior = inner.config.saved.remove("demo");
        let b = demo::build_demo();
        let mut fresh = b.state;
        fresh.demo_date = b.today.clone();
        if let Some(old) = prior {
            if old.inited {
                // giữ cài đặt + ghi chú tự người dùng thêm
                fresh.settings = old.settings;
                let demo_ids = ["n1", "n2", "n3"];
                for n in old.notes.into_iter() {
                    if !demo_ids.contains(&n.id.as_str()) {
                        fresh.notes.push(n);
                    }
                }
                fresh.sprint_overrides = old.sprint_overrides;
            }
        }
        inner.config.saved.insert("demo".into(), fresh);
    }
}

pub fn save_config(dir: &PathBuf, config: &StoreConfig) -> Result<(), String> {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let text = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    let tmp = dir.join("config.json.tmp");
    std::fs::write(&tmp, text).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, dir.join("config.json")).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn save_token(dir: &PathBuf, token: &str) -> Result<(), String> {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let path = dir.join("token.bin");
    if token.is_empty() {
        let _ = std::fs::remove_file(path);
        return Ok(());
    }
    let protected = dpapi::protect(token.as_bytes()).ok_or("Không mã hoá được token.")?;
    std::fs::write(path, protected).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn demo_user() -> User {
    User {
        name: "Nguyễn Văn A".into(),
        email: "nguyen.vana@tencongty.vn".into(),
        initials: "NA".into(),
        account_id: None,
        key: None,
    }
}

fn payload_for(inner: &Inner, mode: &ModeState) -> DataPayload {
    let is_demo = inner.is_demo();
    let today = if is_demo && !mode.demo_date.is_empty() {
        mode.demo_date.clone()
    } else {
        today_str()
    };
    let user = inner.config.session.user.clone().unwrap_or_else(demo_user);
    DataPayload {
        mode: inner.config.session.mode.clone().unwrap_or_default(),
        today,
        now: hhmm_now(),
        server: if is_demo {
            String::new()
        } else {
            inner.config.session.server.clone()
        },
        user,
        hours_per_day: 8.0,
        synced_at: mode.synced_at.clone(),
        statuses: mode.statuses.clone(),
        projects: mode.dataset.projects.clone(),
        sprints: mode.dataset.sprints.clone(),
        issues: mode.dataset.issues.clone(),
        subtasks: mode.dataset.subtasks.clone(),
        worklogs: mode.dataset.worklogs.clone(),
        notes: mode.notes.clone(),
        settings: mode.settings.clone(),
        holidays: mode.dataset.holidays.clone(),
    }
}

pub fn auth_info(inner: &Inner) -> AuthInfo {
    AuthInfo {
        logged_in: inner.is_logged_in(),
        mode: inner.config.session.mode.clone(),
        url: inner.config.session.server.clone(),
        user: inner.config.session.user.clone(),
    }
}

pub fn current_payload(inner: &Inner) -> Option<DataPayload> {
    inner.current().map(|m| payload_for(inner, m))
}

// ------------------------------------------------------------------ chế độ demo

pub fn enter_demo(state: &AppState) -> DataPayload {
    let mut inner = state.inner.lock().unwrap();
    ensure_demo(&mut inner);
    inner.config.session.mode = Some("demo".into());
    inner.config.session.server = String::new();
    inner.config.session.user = Some(demo_user());
    let _ = save_config(&state.dir, &inner.config);
    current_payload(&inner).unwrap()
}

pub fn reset_demo(state: &AppState) -> DataPayload {
    let mut inner = state.inner.lock().unwrap();
    let b = demo::build_demo();
    let mut m = b.state;
    m.demo_date = b.today.clone();
    inner.config.saved.insert("demo".into(), m);
    inner.config.session.mode = Some("demo".into());
    inner.config.session.server = String::new();
    inner.config.session.user = Some(demo_user());
    let _ = save_config(&state.dir, &inner.config);
    current_payload(&inner).unwrap()
}

pub fn logout(state: &AppState) {
    let mut inner = state.inner.lock().unwrap();
    inner.config.session.mode = None;
    inner.config.session.user = None;
    inner.token.clear();
    inner.reminder_guard = None;
    let _ = save_token(&state.dir, "");
    let _ = save_config(&state.dir, &inner.config);
}

// ------------------------------------------------------------------ đăng nhập / đồng bộ Jira

pub async fn login_jira(
    state: &AppState,
    url: &str,
    token: &str,
    insecure: bool,
) -> Result<DataPayload, String> {
    let base = url.trim().trim_end_matches('/').to_string();
    if !(base.starts_with("http://") || base.starts_with("https://")) {
        return Err("Địa chỉ chưa đúng. Cần bắt đầu bằng http:// hoặc https://, ví dụ https://jira.congty.vn.".into());
    }
    let jira = Jira::new(&base, token, insecure)?;
    let me = jira.myself().await.map_err(|e| e.message)?;

    let prev = {
        let inner = state.inner.lock().unwrap();
        inner.config.saved.get("jira").cloned().unwrap_or_default()
    };
    let mut settings = if prev.inited {
        prev.settings.clone()
    } else {
        Settings::default()
    };
    let out = jira::sync_all(&jira, &me, &settings).await?;
    if settings.default_project.is_empty()
        || !out
            .dataset
            .projects
            .iter()
            .any(|p| p.key == settings.default_project)
    {
        settings.default_project = out.project_hint.clone();
    }
    settings.board = out.board.clone();

    let mut sprint_overrides = if prev.inited {
        prev.sprint_overrides.clone()
    } else {
        Default::default()
    };
    sprint_overrides.retain(|id, _| out.dataset.sprints.iter().any(|s| s.id.to_string() == *id));

    let m = ModeState {
        server: base.clone(),
        statuses: demo::demo_statuses(),
        dataset: out.dataset,
        notes: if prev.inited { prev.notes } else { Vec::new() },
        settings,
        synced_at: out.synced_at,
        sprint_overrides,
        demo_date: String::new(),
        inited: true,
    };

    let mut inner = state.inner.lock().unwrap();
    inner.config.saved.insert("jira".into(), m);
    inner.config.session.mode = Some("jira".into());
    inner.config.session.server = base.clone();
    inner.config.session.user = Some(me);
    inner.config.last_server = base;
    inner.config.insecure_tls = insecure;
    inner.token = token.to_string();
    save_config(&state.dir, &inner.config)?;
    save_token(&state.dir, token)?;
    Ok(current_payload(&inner).unwrap())
}

pub async fn sync_now(state: &AppState) -> Result<DataPayload, String> {
    let (url, token, insecure, settings) = {
        let inner = state.inner.lock().unwrap();
        if inner.config.session.mode.as_deref() != Some("jira") {
            return Err("Chỉ đồng bộ được khi đang ở chế độ Jira.".into());
        }
        let m = inner
            .config
            .saved
            .get("jira")
            .ok_or("Chưa có dữ liệu Jira.")?;
        (
            inner.config.session.server.clone(),
            inner.token.clone(),
            inner.config.insecure_tls,
            m.settings.clone(),
        )
    };
    if token.is_empty() {
        return Err("Chưa có token Jira. Đăng nhập lại.".into());
    }
    let jira = Jira::new(&url, &token, insecure)?;
    let me = jira.myself().await.map_err(|e| e.message)?;
    let out = jira::sync_all(&jira, &me, &settings).await?;

    let mut inner = state.inner.lock().unwrap();
    inner.config.session.user = Some(me);
    if let Some(m) = inner.config.saved.get_mut("jira") {
        m.dataset = out.dataset;
        m.statuses = demo::demo_statuses();
        m.settings.board = out.board;
        if m.settings.default_project.is_empty()
            || !m
                .dataset
                .projects
                .iter()
                .any(|p| p.key == m.settings.default_project)
        {
            m.settings.default_project = out.project_hint;
        }
        m.synced_at = out.synced_at;
        m.sprint_overrides
            .retain(|id, _| m.dataset.sprints.iter().any(|s| s.id.to_string() == *id));
    }
    save_config(&state.dir, &inner.config)?;
    Ok(current_payload(&inner).unwrap())
}

// ------------------------------------------------------------------ tiện ích thao tác dữ liệu

fn next_sub_key(dataset: &Dataset, parent: &str) -> String {
    let mut max = 0i64;
    for s in &dataset.subtasks {
        if s.parent == parent {
            if let Some(n) = s.key.rsplit('-').next().and_then(|x| x.parse::<i64>().ok()) {
                max = max.max(n);
            }
        }
    }
    format!("{parent}-{}", max + 1)
}

pub fn with_prefix(pre: &str, name: &str) -> String {
    if pre.is_empty() {
        return name.trim().to_string();
    }
    let head = format!("{pre}:");
    let rest = if name.to_lowercase().starts_with(&head.to_lowercase()) {
        name[head.len().min(name.len())..].trim()
    } else {
        name.trim()
    };
    format!("{head} {rest}")
}

fn require_login(inner: &Inner) -> Result<(), String> {
    if inner.is_logged_in() {
        Ok(())
    } else {
        Err("Chưa đăng nhập.".into())
    }
}

fn jira_client_if_needed(inner: &Inner) -> Result<Option<Jira>, String> {
    if inner.is_demo() {
        return Ok(None);
    }
    if inner.token.is_empty() {
        return Err("Chưa có token Jira. Đăng nhập lại.".into());
    }
    Ok(Some(Jira::new(
        &inner.config.session.server,
        &inner.token,
        inner.config.insecure_tls,
    )?))
}

fn now_hm() -> String {
    let n = now_local();
    format!("{:02}:{:02}", n.hour(), n.minute())
}

fn touch_synced(m: &mut ModeState) {
    if m.demo_date.is_empty() {
        m.synced_at = now_hm();
    } else {
        m.synced_at = now_hm();
    }
}

// ------------------------------------------------------------------ worklog

pub async fn add_log(
    state: &AppState,
    issue: &str,
    date: &str,
    started: &str,
    seconds: i64,
    comment: &str,
) -> Result<MutationResult, String> {
    if seconds <= 0 {
        return Err("Thời gian phải lớn hơn 0.".into());
    }
    let jira = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        jira_client_if_needed(&inner)?
    };
    let mut jira_id: Option<String> = None;
    if let Some(j) = &jira {
        jira_id = Some(
            jira::add_worklog(j, issue, date, started, seconds, comment)
                .await
                .map_err(|e| e.message)?,
        );
    }
    let mut inner = state.inner.lock().unwrap();
    let is_demo = inner.is_demo();
    let id = if is_demo {
        gen_id("w")
    } else {
        jira_id.clone().unwrap_or_else(|| gen_id("w"))
    };
    if let Some(m) = inner.current_mut() {
        m.dataset.worklogs.push(Worklog {
            id: id.clone(),
            date: date.to_string(),
            started: started.to_string(),
            issue: issue.to_string(),
            seconds,
            comment: comment.to_string(),
        });
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: None,
        worklog_id: Some(id),
        new_sub_key: None,
    })
}

pub async fn update_log(
    state: &AppState,
    id: &str,
    date: &str,
    started: &str,
    seconds: i64,
    comment: &str,
) -> Result<MutationResult, String> {
    if seconds <= 0 {
        return Err("Thời gian phải lớn hơn 0.".into());
    }
    let (jira, issue) = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        let j = jira_client_if_needed(&inner)?;
        let m = inner.current().ok_or("Chưa có dữ liệu.")?;
        let w = m
            .dataset
            .worklogs
            .iter()
            .find(|w| w.id == id)
            .ok_or("Không tìm thấy log cần sửa.")?;
        (j, w.issue.clone())
    };
    if let Some(j) = &jira {
        jira::update_worklog(j, &issue, id, date, started, seconds, comment)
            .await
            .map_err(|e| e.message)?;
    }
    let mut inner = state.inner.lock().unwrap();
    if let Some(m) = inner.current_mut() {
        if let Some(w) = m.dataset.worklogs.iter_mut().find(|w| w.id == id) {
            w.date = date.to_string();
            w.started = started.to_string();
            w.seconds = seconds;
            w.comment = comment.to_string();
        }
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: Some(id.to_string()),
        worklog_id: Some(id.to_string()),
        new_sub_key: None,
    })
}

pub async fn delete_log(state: &AppState, id: &str) -> Result<MutationResult, String> {
    let (jira, issue) = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        let j = jira_client_if_needed(&inner)?;
        let m = inner.current().ok_or("Chưa có dữ liệu.")?;
        let w = m
            .dataset
            .worklogs
            .iter()
            .find(|w| w.id == id)
            .ok_or("Không tìm thấy log cần xoá.")?;
        (j, w.issue.clone())
    };
    if let Some(j) = &jira {
        jira::delete_worklog(j, &issue, id)
            .await
            .map_err(|e| e.message)?;
    }
    let mut inner = state.inner.lock().unwrap();
    if let Some(m) = inner.current_mut() {
        m.dataset.worklogs.retain(|w| w.id != id);
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: Some(id.to_string()),
        worklog_id: None,
        new_sub_key: None,
    })
}

/// Khôi phục log đã xoá (undo) — chỉ dùng cho chế độ demo.
pub fn restore_log(state: &AppState, mut w: Worklog) -> Result<MutationResult, String> {
    let mut inner = state.inner.lock().unwrap();
    require_login(&inner)?;
    if w.id.is_empty() {
        w.id = gen_id("w");
    }
    if let Some(m) = inner.current_mut() {
        if !m.dataset.worklogs.iter().any(|x| x.id == w.id) {
            m.dataset.worklogs.push(w);
        }
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: None,
        worklog_id: None,
        new_sub_key: None,
    })
}

// ------------------------------------------------------------------ sub-task

pub async fn create_subtask(
    state: &AppState,
    parent: &str,
    summary: &str,
    estimate_seconds: i64,
) -> Result<MutationResult, String> {
    if summary.trim().is_empty() {
        return Err("Chưa có tên sub-task.".into());
    }
    let jira = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        jira_client_if_needed(&inner)?
    };
    let mut new_key: Option<String> = None;
    if let Some(j) = &jira {
        let key = jira::create_subtask(j, parent, summary, estimate_seconds)
            .await
            .map_err(|e| e.message)?;
        new_key = Some(key);
    }
    let mut inner = state.inner.lock().unwrap();
    let key = match new_key {
        Some(k) => k,
        None => {
            let m = inner.current().ok_or("Chưa có dữ liệu.")?;
            next_sub_key(&m.dataset, parent)
        }
    };
    if let Some(m) = inner.current_mut() {
        let status = m
            .dataset
            .issues
            .iter()
            .find(|i| i.key == parent)
            .map(|i| i.status.clone())
            .unwrap_or_else(|| "todo".into());
        m.dataset.subtasks.push(Subtask {
            key: key.clone(),
            parent: parent.to_string(),
            summary: summary.trim().to_string(),
            estimate: secs_to_hours(estimate_seconds),
            status,
            jira_status: String::new(),
        });
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: None,
        worklog_id: None,
        new_sub_key: Some(key),
    })
}

pub async fn delete_subtask(state: &AppState, key: &str) -> Result<MutationResult, String> {
    let jira = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        jira_client_if_needed(&inner)?
    };
    if let Some(j) = &jira {
        jira::delete_issue(j, key).await.map_err(|e| e.message)?;
    }
    let mut inner = state.inner.lock().unwrap();
    if let Some(m) = inner.current_mut() {
        m.dataset.subtasks.retain(|s| s.key != key);
        m.dataset.worklogs.retain(|w| w.issue != key);
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: None,
        worklog_id: None,
        new_sub_key: None,
    })
}

// ------------------------------------------------------------------ trạng thái

pub async fn set_status(
    state: &AppState,
    keys: &[String],
    status: &str,
) -> Result<StatusResult, String> {
    let (jira, targets) = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        let j = jira_client_if_needed(&inner)?;
        let m = inner.current().ok_or("Chưa có dữ liệu.")?;
        let mut seen = std::collections::HashSet::new();
        let mut targets: Vec<(String, String)> = Vec::new();
        for k in keys {
            let issue_key = if let Some(s) = m.dataset.subtasks.iter().find(|s| &s.key == k) {
                s.parent.clone()
            } else if m.dataset.issues.iter().any(|i| &i.key == k) {
                k.clone()
            } else {
                continue;
            };
            if !seen.insert(issue_key.clone()) {
                continue;
            }
            if let Some(issue) = m.dataset.issues.iter().find(|i| i.key == issue_key) {
                if issue.status != status {
                    targets.push((issue_key.clone(), issue.status.clone()));
                }
            }
        }
        (j, targets)
    };
    if targets.is_empty() {
        let inner = state.inner.lock().unwrap();
        return Ok(StatusResult {
            data: current_payload(&inner).unwrap(),
            changed: vec![],
            errors: vec![],
        });
    }

    let mut errors: Vec<String> = Vec::new();
    let mut changed: Vec<ChangedStatus> = Vec::new();
    let mut applied: Vec<(String, String)> = Vec::new();
    if let Some(j) = &jira {
        for (key, from) in &targets {
            match jira::set_status(j, key, status).await {
                Ok(jname) => {
                    changed.push(ChangedStatus {
                        key: key.clone(),
                        from: from.clone(),
                        to: status.to_string(),
                    });
                    applied.push((key.clone(), jname));
                }
                Err(e) => errors.push(format!("{key}: {}", e.message)),
            }
        }
    } else {
        for (key, from) in &targets {
            changed.push(ChangedStatus {
                key: key.clone(),
                from: from.clone(),
                to: status.to_string(),
            });
            applied.push((key.clone(), String::new()));
        }
    }

    let mut inner = state.inner.lock().unwrap();
    if let Some(m) = inner.current_mut() {
        for (key, jname) in &applied {
            if let Some(i) = m.dataset.issues.iter_mut().find(|i| &i.key == key) {
                i.status = status.to_string();
                if !jname.is_empty() {
                    i.jira_status = jname.clone();
                }
            }
            for s in m.dataset.subtasks.iter_mut() {
                if &s.parent == key {
                    s.status = status.to_string();
                }
            }
        }
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(StatusResult {
        data,
        changed,
        errors,
    })
}

pub async fn restore_status(
    state: &AppState,
    items: &[RestoreStatus],
) -> Result<StatusResult, String> {
    if items.is_empty() {
        let inner = state.inner.lock().unwrap();
        return Ok(StatusResult {
            data: current_payload(&inner).unwrap(),
            changed: vec![],
            errors: vec![],
        });
    }
    let (jira, list) = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        let j = jira_client_if_needed(&inner)?;
        (j, items.to_vec())
    };
    let mut errors = Vec::new();
    if let Some(j) = &jira {
        for it in &list {
            if let Err(e) = jira::set_status(j, &it.key, &it.from).await {
                errors.push(format!("{}: {}", it.key, e.message));
            }
        }
    }
    let mut inner = state.inner.lock().unwrap();
    if let Some(m) = inner.current_mut() {
        for it in &list {
            if let Some(i) = m.dataset.issues.iter_mut().find(|i| i.key == it.key) {
                i.status = it.from.clone();
            }
            for s in m.dataset.subtasks.iter_mut() {
                if s.parent == it.key {
                    s.status = it.from.clone();
                }
            }
        }
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(StatusResult {
        data,
        changed: vec![],
        errors,
    })
}

// ------------------------------------------------------------------ ghi chú tạm

pub fn save_note(
    state: &AppState,
    text: &str,
    prefix: &str,
    sprint: Option<i64>,
    seconds: Option<i64>,
) -> Result<MutationResult, String> {
    if text.trim().is_empty() {
        return Err("Ghi chú trống.".into());
    }
    let mut inner = state.inner.lock().unwrap();
    require_login(&inner)?;
    let is_demo = inner.is_demo();
    let now = now_local();
    let (date, time) = {
        let m = inner.current().ok_or("Chưa có dữ liệu.")?;
        let date = if is_demo && !m.demo_date.is_empty() {
            m.demo_date.clone()
        } else {
            today_str()
        };
        (date, format!("{:02}:{:02}", now.hour(), now.minute()))
    };
    let note = Note {
        id: gen_id("n"),
        date,
        time,
        text: text.trim().to_string(),
        prefix: prefix.to_string(),
        sprint,
        seconds,
    };
    let nid = note.id.clone();
    if let Some(m) = inner.current_mut() {
        m.notes.push(note);
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: Some(nid),
        worklog_id: None,
        new_sub_key: None,
    })
}

/// Khôi phục ghi chú đã xoá (undo) — giữ nguyên id cũ nếu không trùng.
pub fn restore_note(state: &AppState, mut note: Note) -> Result<MutationResult, String> {
    let mut inner = state.inner.lock().unwrap();
    require_login(&inner)?;
    if note.id.is_empty() {
        note.id = gen_id("n");
    }
    let nid = note.id.clone();
    if let Some(m) = inner.current_mut() {
        if !m.notes.iter().any(|x| x.id == note.id) {
            m.notes.push(note);
        }
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: Some(nid),
        worklog_id: None,
        new_sub_key: None,
    })
}

pub fn delete_note(state: &AppState, id: &str) -> Result<MutationResult, String> {
    let mut inner = state.inner.lock().unwrap();
    require_login(&inner)?;
    if let Some(m) = inner.current_mut() {
        m.notes.retain(|n| n.id != id);
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: Some(id.to_string()),
        worklog_id: None,
        new_sub_key: None,
    })
}

/// Gán ghi chú vào sub-task (tuỳ chọn tạo sub-task và log luôn).
#[allow(clippy::too_many_arguments)]
pub async fn assign_note(
    state: &AppState,
    note_id: &str,
    parent: &str,
    prefix: &str,
    name: &str,
    log: bool,
    seconds: i64,
) -> Result<MutationResult, String> {
    let summary = with_prefix(prefix, name);
    if summary.trim().is_empty() || summary.trim() == ":" {
        return Err("Chưa có tên sub-task.".into());
    }
    let (jira, note, today, started) = {
        let inner = state.inner.lock().unwrap();
        require_login(&inner)?;
        let j = jira_client_if_needed(&inner)?;
        let m = inner.current().ok_or("Chưa có dữ liệu.")?;
        let note = m
            .notes
            .iter()
            .find(|n| n.id == note_id)
            .cloned()
            .ok_or("Không tìm thấy ghi chú.")?;
        let today = if inner.is_demo() && !m.demo_date.is_empty() {
            m.demo_date.clone()
        } else {
            today_str()
        };
        (j, note, today, now_hm())
    };

    let est_secs = if log { seconds.max(0) } else { 0 };
    let sub_key: String;
    let mut worklog_id: Option<String> = None;

    if let Some(j) = &jira {
        let key = jira::create_subtask(j, parent, &summary, est_secs)
            .await
            .map_err(|e| e.message)?;
        if log {
            let id = jira::add_worklog(j, &key, &today, &started, seconds, "")
                .await
                .map_err(|e| e.message)?;
            worklog_id = Some(id);
        }
        sub_key = key;
    } else {
        let inner = state.inner.lock().unwrap();
        let m = inner.current().ok_or("Chưa có dữ liệu.")?;
        sub_key = next_sub_key(&m.dataset, parent);
    }

    let mut inner = state.inner.lock().unwrap();
    if let Some(m) = inner.current_mut() {
        let status = m
            .dataset
            .issues
            .iter()
            .find(|i| i.key == parent)
            .map(|i| i.status.clone())
            .unwrap_or_else(|| "todo".into());
        m.dataset.subtasks.push(Subtask {
            key: sub_key.clone(),
            parent: parent.to_string(),
            summary: summary.clone(),
            estimate: secs_to_hours(est_secs),
            status,
            jira_status: String::new(),
        });
        if log {
            let wid = worklog_id.clone().unwrap_or_else(|| gen_id("w"));
            worklog_id = Some(wid.clone());
            m.dataset.worklogs.push(Worklog {
                id: wid,
                date: today,
                started,
                issue: sub_key.clone(),
                seconds,
                comment: String::new(),
            });
        }
        m.notes.retain(|n| n.id != note.id);
        touch_synced(m);
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(MutationResult {
        data,
        id: None,
        worklog_id,
        new_sub_key: Some(sub_key),
    })
}

// ------------------------------------------------------------------ cài đặt / sprint

pub fn save_settings(state: &AppState, mut settings: Settings) -> Result<SettingsResult, String> {
    // Làm sạch dữ liệu trước khi lưu
    let mut clean: Vec<String> = Vec::new();
    for p in settings.prefixes.iter() {
        let p = p.trim().trim_end_matches(':').trim().to_string();
        if !p.is_empty() && !clean.iter().any(|x| x.eq_ignore_ascii_case(&p)) {
            clean.push(p);
        }
    }
    settings.prefixes = clean;
    if settings.default_prefix.is_empty() {
        // giữ rỗng
    } else if let Some(found) = settings
        .prefixes
        .iter()
        .find(|p| p.eq_ignore_ascii_case(&settings.default_prefix))
    {
        settings.default_prefix = found.clone();
    } else {
        settings.default_prefix.clear();
    }
    if settings.reminder.every_min == 0 {
        settings.reminder.every_min = 60;
    }
    settings.reminder.at = norm_hm(&settings.reminder.at, "17:30");
    settings.reminder.from = norm_hm(&settings.reminder.from, "09:00");
    settings.reminder.to = norm_hm(&settings.reminder.to, "18:00");
    if !matches!(
        settings.reminder.style.as_str(),
        "center" | "tl" | "tr" | "bl" | "br" | "island"
    ) {
        settings.reminder.style = "center".into();
    }
    if !matches!(settings.reminder.mode.as_str(), "hour" | "minute") {
        settings.reminder.mode = "hour".into();
    }
    settings.reminder.hotkey = settings.reminder.hotkey.trim().to_string();

    let mut inner = state.inner.lock().unwrap();
    {
        let m = inner.current_mut().ok_or("Chưa có dữ liệu.")?;
        m.settings = settings.clone();
    }
    save_config(&state.dir, &inner.config)?;
    let data = current_payload(&inner).unwrap();
    let settings_out = inner.current().map(|m| m.settings.clone()).unwrap_or(settings);
    Ok(SettingsResult {
        hotkey_error: None,
        settings: settings_out,
        data,
    })
}

fn norm_hm(v: &str, fallback: &str) -> String {
    match parse_hm(v) {
        Some((h, m)) => format!("{h:02}:{m:02}"),
        None => fallback.to_string(),
    }
}

pub fn set_sprint_dates(
    state: &AppState,
    sprint_id: i64,
    start: Option<&str>,
    end: Option<&str>,
) -> Result<DataPayload, String> {
    let mut inner = state.inner.lock().unwrap();
    require_login(&inner)?;
    {
        let m = inner.current_mut().ok_or("Chưa có dữ liệu.")?;
        if let Some(sp) = m.dataset.sprints.iter_mut().find(|s| s.id == sprint_id) {
            if let Some(s) = start {
                if parse_date(s).is_some() {
                    sp.start = s.to_string();
                }
            }
            if let Some(e) = end {
                if parse_date(e).is_some() {
                    sp.end = e.to_string();
                }
            }
            let entry = m
                .sprint_overrides
                .entry(sprint_id.to_string())
                .or_default();
            entry.start = sp.start.clone();
            entry.end = sp.end.clone();
        }
    }
    let data = current_payload(&inner).unwrap();
    save_config(&state.dir, &inner.config)?;
    Ok(data)
}

// ------------------------------------------------------------------ nhắc log

pub fn next_reminder_at(settings: &Settings, now: OffsetDateTime) -> Option<OffsetDateTime> {
    let r = &settings.reminder;
    if !r.on {
        return None;
    }
    let today = now.date();
    let work_ok = |d: time::Date| -> bool { !is_weekend(d) || !r.workdays_only };
    let day_abs = |d: time::Date| d.to_julian_day() as i64 * 86400;
    let now_abs =
        day_abs(today) + now.hour() as i64 * 3600 + now.minute() as i64 * 60 + now.second() as i64;
    let max_days = 370;
    if r.mode == "hour" {
        let (h, m) = parse_hm(&r.at).unwrap_or((17, 30));
        let hms = h as i64 * 3600 + m as i64 * 60;
        for i in 0..max_days {
            let d = add_days(today, i);
            if !work_ok(d) {
                continue;
            }
            let t = day_abs(d) + hms;
            if t > now_abs {
                return at_abs(t);
            }
        }
        None
    } else {
        let (fh, fm) = parse_hm(&r.from).unwrap_or((9, 0));
        let (th, tm) = parse_hm(&r.to).unwrap_or((18, 0));
        let start = fh as i64 * 3600 + fm as i64 * 60;
        let end = th as i64 * 3600 + tm as i64 * 60;
        let every = (r.every_min.max(1) as i64) * 60;
        if end < start {
            return None;
        }
        for i in 0..max_days {
            let d = add_days(today, i);
            if !work_ok(d) {
                continue;
            }
            let base = day_abs(d);
            let mut t = base + start;
            while t <= base + end {
                if t > now_abs {
                    return at_abs(t);
                }
                t += every;
            }
        }
        None
    }
}

fn at_abs(abs: i64) -> Option<OffsetDateTime> {
    let days = abs.div_euclid(86400);
    let rem = abs.rem_euclid(86400);
    let d = time::Date::from_julian_day(days as i32).ok()?;
    let (h, m, s) = (
        (rem / 3600) as u8,
        ((rem % 3600) / 60) as u8,
        (rem % 60) as u8,
    );
    let t = time::Time::from_hms(h, m, s).ok()?;
    Some(time::PrimitiveDateTime::new(d, t).assume_offset(now_local().offset()))
}

pub fn seconds_until_next(settings: &Settings, now: OffsetDateTime) -> Option<i64> {
    let nx = next_reminder_at(settings, now)?;
    Some((nx - now).whole_seconds().max(0))
}
