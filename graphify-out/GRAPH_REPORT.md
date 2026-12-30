# Graph Report - jira-desktop-rust  (2026-12-30)

## Corpus Check
- 30 files · ~65,647 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 472 nodes · 1278 edges · 17 communities (11 shown, 6 thin omitted)
- Extraction: 90% EXTRACTED · 10% INFERRED · 0% AMBIGUOUS · INFERRED: 129 edges (avg confidence: 0.59)
- Token cost: 94,337 input · 3,500 output

## Community Hubs (Navigation)
- App UI Logic
- Prototype UI Logic
- App State & Undo
- Data Models
- Tauri Commands & Setup
- Utilities & Demo Data
- Jira REST Client
- App Docs & Screens
- Design Mockup Screens
- Tauri Configuration
- Capabilities & Permissions
- Cargo Manifest

## God Nodes (most connected - your core abstractions)
1. `AppState` - 48 edges
2. `DataPayload` - 27 edges
3. `current_payload()` - 25 edges
4. `fmtDur()` - 22 edges
5. `MutationResult` - 22 edges
6. `save_config()` - 22 edges
7. `fmtDur()` - 22 edges
8. `assign_note()` - 20 edges
9. `applyData()` - 19 edges
10. `Jira` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Toast with Hoàn tác (undo) action` --semantically_similar_to--> `Hoàn tác (undo toast) mechanism`  [INFERRED] [semantically similar]
  ui/index.html → README.md
- `Ghi chú tạm (temporary notes) screen` --references--> `View: Ghi chú tạm (notes list)`  [INFERRED]
  README.md → ui/index.html
- `Source code structure (src/, ui/, design/)` --references--> `Jira Desktop static frontend (ui/index.html)`  [INFERRED]
  README.md → ui/index.html
- `Log nhanh screen` --references--> `View: Log nhanh (quick log form)`  [INFERRED]
  README.md → ui/index.html
- `Lịch (sprint calendar) screen` --references--> `View: Lịch (sprint calendar)`  [INFERRED]
  README.md → ui/index.html

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Log-Time Entry Flow Across Views and Modals** — design_index_html_quick_log, design_index_html_quick_log_modal, design_index_html_logwork_modal, design_index_html_date_picker [EXTRACTED 1.00]
- **Reminder Note to Sub-task Assignment Pipeline** — design_index_html_reminder_modal, design_index_html_notes_view, design_index_html_assign_modal, design_index_html_new_subtask_modal, design_index_html_subtask_prefix [EXTRACTED 1.00]
- **Six main app screens** — readme_log_nhanh, readme_lich, readme_log_work, readme_cong_viec, readme_ghi_chu_tam, readme_cai_dat, ui_index_view_log, ui_index_view_calendar, ui_index_view_worklogs, ui_index_view_tasks, ui_index_view_notes, ui_index_view_settings [EXTRACTED 1.00]
- **App modal dialogs** — ui_index_modal_remind, ui_index_modal_assign, ui_index_modal_newsub, ui_index_modal_logwork, ui_index_modal_quicklog [INFERRED 0.85]

## Communities (17 total, 6 thin omitted)

### Community 0 - "App UI Logic"
Cohesion: 0.06
Nodes (90): addPrefix(), afterLogChange(), applyData(), applyStatus(), bindBackendEvents(), bindWindowControls(), boot(), buildItems() (+82 more)

### Community 1 - "Prototype UI Logic"
Cohesion: 0.06
Nodes (73): addPrefix(), afterLogChange(), applyStatus(), buildItems(), card(), clearQlTask(), closeDatePicker(), closeModals() (+65 more)

### Community 2 - "App State & Undo"
Cohesion: 0.13
Nodes (55): cmd_add_log(), cmd_assign_note(), cmd_boot(), cmd_create_subtask(), cmd_delete_log(), cmd_delete_note(), cmd_delete_subtask(), cmd_restore_log() (+47 more)

### Community 3 - "Data Models"
Cohesion: 0.11
Nodes (31): cmd_save_settings(), AuthInfo, Board, BootPayload, ChangedStatus, DataPayload, Dataset, default_at() (+23 more)

### Community 4 - "Tauri Commands & Setup"
Cohesion: 0.10
Nodes (17): set_autostart(), apply_autostart(), cmd_login(), cmd_login_demo(), cmd_logout(), cmd_reset_demo(), current_hotkey(), EV_HOTKEY_REMIND (+9 more)

### Community 5 - "Utilities & Demo Data"
Cohesion: 0.10
Nodes (24): build_demo(), demo_statuses(), DemoBuild, ModeState, protect(), unprotect(), cmd_next_reminder(), at_abs() (+16 more)

### Community 6 - "Jira REST Client"
Cohesion: 0.18
Nodes (22): add_worklog(), author_matches(), create_subtask(), date_prefix(), delete_issue(), delete_worklog(), fetch_issue_worklogs(), friendly_net() (+14 more)

### Community 7 - "App Docs & Screens"
Cohesion: 0.11
Nodes (28): Jira Desktop (Tauri 2 + Rust) README, Cài đặt (settings) screen, Source code structure (src/, ui/, design/), Công việc (kanban) screen, Demo mode with sample data, Ghi chú tạm (temporary notes) screen, Jira REST API usage, Lịch (sprint calendar) screen (+20 more)

### Community 8 - "Design Mockup Screens"
Cohesion: 0.14
Nodes (18): Desktop App Shell (titlebar + sidebar + main), Assign Note to Sub-task Modal, Sprint Calendar View, Shared Date Picker Popup, Login Screen (Jira URL + Personal Access Token), Log Work Modal, Create Sub-task Modal, Temporary Notes View (Ghi chu tam) (+10 more)

### Community 9 - "Tauri Configuration"
Cohesion: 0.11
Nodes (18): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+10 more)

### Community 10 - "Capabilities & Permissions"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

## Knowledge Gaps
- **9 isolated node(s):** `jira-desktop`, `ModeState`, `Reserved Font Name`, `Login Screen (Jira URL + Personal Access Token)`, `Sprint Calendar View` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 80 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppState` connect `App State & Undo` to `Data Models`, `Tauri Commands & Setup`, `Utilities & Demo Data`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Are the 25 inferred relationships involving `AppState` (e.g. with `apply_autostart()` and `cmd_add_log()`) actually correct?**
  _`AppState` has 25 INFERRED edges - model-reasoned connections that need verification._
- **What connects `jira-desktop`, `ModeState`, `Reserved Font Name` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App UI Logic` be split into smaller, more focused modules?**
  _Cohesion score 0.05755879059350504 - nodes in this community are weakly interconnected._
- **Why does `now_local()` connect `Utilities & Demo Data` to `App State & Undo`, `Tauri Commands & Setup`, `Jira REST Client`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **Are the 12 inferred relationships involving `DataPayload` (e.g. with `cmd_login()` and `cmd_login_demo()`) actually correct?**
  _`DataPayload` has 12 INFERRED edges - model-reasoned connections that need verification._
- **Should `Prototype UI Logic` be split into smaller, more focused modules?**
  _Cohesion score 0.06296296296296296 - nodes in this community are weakly interconnected._