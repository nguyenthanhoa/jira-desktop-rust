use serde::{Deserialize, Serialize};
use std::collections::HashMap;

fn default_true() -> bool {
    true
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct User {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub initials: String,
    #[serde(default)]
    pub account_id: Option<String>,
    #[serde(default)]
    pub key: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub id: String,
    pub name: String,
    pub color: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub key: String,
    #[serde(default)]
    pub name: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Sprint {
    pub id: i64,
    #[serde(default)]
    pub project: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub start: String,
    #[serde(default)]
    pub end: String,
    #[serde(default)]
    pub state: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Issue {
    pub key: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub sprint: Option<i64>,
    #[serde(default)]
    pub estimate: f64,
    #[serde(default)]
    pub jira_status: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Subtask {
    pub key: String,
    #[serde(default)]
    pub parent: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub estimate: f64,
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub jira_status: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Worklog {
    pub id: String,
    #[serde(default)]
    pub date: String,
    #[serde(default)]
    pub started: String,
    #[serde(default)]
    pub issue: String,
    #[serde(default)]
    pub seconds: i64,
    #[serde(default)]
    pub comment: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Holiday {
    pub date: String,
    #[serde(default)]
    pub name: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub date: String,
    #[serde(default)]
    pub time: String,
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub prefix: String,
    #[serde(default)]
    pub sprint: Option<i64>,
    #[serde(default)]
    pub seconds: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Board {
    #[serde(default)]
    pub id: u64,
    #[serde(default)]
    pub name: String,
}

impl Default for Board {
    fn default() -> Self {
        Board {
            id: 0,
            name: String::new(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Reminder {
    #[serde(default = "default_true")]
    pub on: bool,
    #[serde(default = "default_mode")]
    pub mode: String,
    #[serde(default = "default_at")]
    pub at: String,
    #[serde(default = "default_every")]
    pub every_min: u32,
    #[serde(default = "default_from")]
    pub from: String,
    #[serde(default = "default_to")]
    pub to: String,
    #[serde(default = "default_true")]
    pub workdays_only: bool,
    #[serde(default = "default_style")]
    pub style: String,
    #[serde(default = "default_hotkey")]
    pub hotkey: String,
}

fn default_mode() -> String {
    "hour".into()
}
fn default_at() -> String {
    "17:30".into()
}
fn default_every() -> u32 {
    60
}
fn default_from() -> String {
    "09:00".into()
}
fn default_to() -> String {
    "18:00".into()
}
fn default_style() -> String {
    "center".into()
}
fn default_hotkey() -> String {
    "Ctrl+Alt+L".into()
}

impl Default for Reminder {
    fn default() -> Self {
        Self {
            on: true,
            mode: default_mode(),
            at: default_at(),
            every_min: default_every(),
            from: default_from(),
            to: default_to(),
            workdays_only: true,
            style: default_style(),
            hotkey: default_hotkey(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    #[serde(default)]
    pub default_project: String,
    #[serde(default)]
    pub reminder: Reminder,
    #[serde(default = "default_prefixes")]
    pub prefixes: Vec<String>,
    #[serde(default)]
    pub default_prefix: String,
    #[serde(default = "default_sprint_source")]
    pub sprint_source: String,
    #[serde(default)]
    pub board: Board,
}

fn default_prefixes() -> Vec<String> {
    vec!["dev".into(), "test".into(), "docs".into(), "review".into()]
}
fn default_sprint_source() -> String {
    "auto".into()
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            default_project: String::new(),
            reminder: Reminder::default(),
            prefixes: default_prefixes(),
            default_prefix: String::new(),
            sprint_source: default_sprint_source(),
            board: Board::default(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Dataset {
    #[serde(default)]
    pub projects: Vec<Project>,
    #[serde(default)]
    pub sprints: Vec<Sprint>,
    #[serde(default)]
    pub issues: Vec<Issue>,
    #[serde(default)]
    pub subtasks: Vec<Subtask>,
    #[serde(default)]
    pub worklogs: Vec<Worklog>,
    #[serde(default)]
    pub holidays: Vec<Holiday>,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SprintDates {
    pub start: String,
    pub end: String,
}

/// Trạng thái của một chế độ (demo hoặc jira): dữ liệu + ghi chú + cài đặt.
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ModeState {
    #[serde(default)]
    pub server: String,
    #[serde(default)]
    pub statuses: Vec<Status>,
    #[serde(default)]
    pub dataset: Dataset,
    #[serde(default)]
    pub notes: Vec<Note>,
    #[serde(default)]
    pub settings: Settings,
    #[serde(default)]
    pub synced_at: String,
    #[serde(default)]
    pub sprint_overrides: HashMap<String, SprintDates>,
    #[serde(default)]
    pub demo_date: String,
    #[serde(default)]
    pub inited: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    /// "jira" | "demo" | None
    #[serde(default)]
    pub mode: Option<String>,
    #[serde(default)]
    pub server: String,
    #[serde(default)]
    pub user: Option<User>,
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct StoreConfig {
    #[serde(default)]
    pub session: Session,
    /// keyed by "demo" | "jira"
    #[serde(default)]
    pub saved: HashMap<String, ModeState>,
    #[serde(default)]
    pub last_server: String,
    #[serde(default)]
    pub insecure_tls: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthInfo {
    pub logged_in: bool,
    pub mode: Option<String>,
    pub url: String,
    pub user: Option<User>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DataPayload {
    pub mode: String,
    pub today: String,
    pub now: String,
    pub server: String,
    pub user: User,
    pub hours_per_day: f64,
    pub synced_at: String,
    pub statuses: Vec<Status>,
    pub projects: Vec<Project>,
    pub sprints: Vec<Sprint>,
    pub issues: Vec<Issue>,
    pub subtasks: Vec<Subtask>,
    pub worklogs: Vec<Worklog>,
    pub notes: Vec<Note>,
    pub settings: Settings,
    pub holidays: Vec<Holiday>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MutationResult {
    pub data: DataPayload,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub worklog_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new_sub_key: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsResult {
    pub hotkey_error: Option<String>,
    pub settings: Settings,
    pub data: DataPayload,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreStatus {
    pub key: String,
    pub from: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangedStatus {
    pub key: String,
    pub from: String,
    pub to: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StatusResult {
    pub data: DataPayload,
    pub changed: Vec<ChangedStatus>,
    pub errors: Vec<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BootPayload {
    pub auth: AuthInfo,
    pub data: Option<DataPayload>,
}
