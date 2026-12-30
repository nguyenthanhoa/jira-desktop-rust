# Graph Report - jira-desktop-rust  (2026-12-30)

## Corpus Check
- 59 files · ~123,926 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .woff2 2, .ico 1)

## Summary
- 718 nodes · 1534 edges · 35 communities (28 shown, 7 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 136 edges (avg confidence: 0.61)
- Token cost: 130,411 input · 0 output

## Community Hubs (Navigation)
- UI Screens, Modals, Font License
- design/app.js
- lib.rs
- ui/app.js
- steps
- model.rs
- jira.rs
- util.rs
- common.ps1
- Tasks: [FEATURE NAME]
- speckit-analyze/SKILL.md
- markdown_sections.py
- tauri.conf.json
- Execution Steps
- Feature Specification: [FEATURE NAME]
- Core Principles
- Core Principles
- speckit-plan/SKILL.md
- speckit-specify/SKILL.md
- speckit-tasks/SKILL.md
- Jira Desktop (Tauri 2 + Rust)
- Implementation Plan: [FEATURE]
- speckit-checklist/SKILL.md
- speckit-clarify/SKILL.md
- speckit-implement/SKILL.md
- default.json
- speckit-constitution/SKILL.md
- [CHECKLIST TYPE] Checklist: [FEATURE NAME]
- combo_to_shortcut
- jira-desktop

## God Nodes (most connected - your core abstractions)
1. `AppState` - 48 edges
2. `DataPayload` - 27 edges
3. `current_payload()` - 25 edges
4. `MutationResult` - 22 edges
5. `save_config()` - 22 edges
6. `fmtDur()` - 22 edges
7. `fmtDur()` - 22 edges
8. `assign_note()` - 20 edges
9. `applyData()` - 19 edges
10. `Jira` - 17 edges

## Surprising Connections (you probably didn't know these)
- `DemoBuild` --references--> `ModeState`  [INFERRED]
  src/demo.rs → src/model.rs
- `SyncOutput` --references--> `Board`  [INFERRED]
  src/jira.rs → src/model.rs
- `SyncOutput` --references--> `Dataset`  [INFERRED]
  src/jira.rs → src/model.rs
- `sync_all()` --references--> `Settings`  [INFERRED]
  src/jira.rs → src/model.rs
- `sync_all()` --calls--> `now_local()`  [INFERRED]
  src/jira.rs → src/util.rs

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Log-Time Entry Flow Across Views and Modals** — design_index_html_quick_log, design_index_html_quick_log_modal, design_index_html_logwork_modal, design_index_html_date_picker [EXTRACTED 1.00]
- **Reminder Note to Sub-task Assignment Pipeline** — design_index_html_reminder_modal, design_index_html_notes_view, design_index_html_assign_modal, design_index_html_new_subtask_modal, design_index_html_subtask_prefix [EXTRACTED 1.00]

## Communities (35 total, 7 thin omitted)

### Community 0 - "UI Screens, Modals, Font License"
Cohesion: 0.14
Nodes (18): Desktop App Shell (titlebar + sidebar + main), Assign Note to Sub-task Modal, Sprint Calendar View, Shared Date Picker Popup, Login Screen (Jira URL + Personal Access Token), Log Work Modal, Create Sub-task Modal, Temporary Notes View (Ghi chu tam) (+10 more)

### Community 1 - "design/app.js"
Cohesion: 0.06
Nodes (73): addPrefix(), afterLogChange(), applyStatus(), buildItems(), card(), clearQlTask(), closeDatePicker(), closeModals() (+65 more)

### Community 2 - "lib.rs"
Cohesion: 0.07
Nodes (77): set_autostart(), protect(), unprotect(), apply_autostart(), cmd_add_log(), cmd_assign_note(), cmd_boot(), cmd_create_subtask() (+69 more)

### Community 3 - "ui/app.js"
Cohesion: 0.06
Nodes (90): addPrefix(), afterLogChange(), applyData(), applyStatus(), bindBackendEvents(), bindWindowControls(), boot(), buildItems() (+82 more)

### Community 4 - "steps"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 5 - "model.rs"
Cohesion: 0.11
Nodes (28): AuthInfo, Board, BootPayload, ChangedStatus, DataPayload, Dataset, default_at(), default_every() (+20 more)

### Community 6 - "jira.rs"
Cohesion: 0.19
Nodes (22): add_worklog(), author_matches(), create_subtask(), date_prefix(), delete_issue(), delete_worklog(), fetch_issue_worklogs(), friendly_net() (+14 more)

### Community 7 - "util.rs"
Cohesion: 0.12
Nodes (20): build_demo(), demo_statuses(), DemoBuild, ModeState, Status, at_abs(), next_reminder_at(), seconds_until_next() (+12 more)

### Community 8 - "common.ps1"
Cohesion: 0.16
Nodes (20): ConvertTo-AsciiJson(), Find-SpecifyRoot(), Format-SpecKitCommand(), Get-CurrentBranch(), Get-FeaturePathsEnv(), Get-InvokeSeparator(), Get-NormalizedPriority(), Get-Python3Command() (+12 more)

### Community 9 - "Tasks: [FEATURE NAME]"
Cohesion: 0.07
Nodes (26): Dependencies & Execution Order, Format: `[ID] [P?] [Story] Description`, Implementation for User Story 1, Implementation for User Story 2, Implementation for User Story 3, Implementation Strategy, Incremental Delivery, MVP First (User Story 1 Only) (+18 more)

### Community 10 - "speckit-analyze/SKILL.md"
Cohesion: 0.08
Nodes (25): 1. Initialize Analysis Context, 2. Load Artifacts (Progressive Disclosure), 3. Build Semantic Models, 4. Detection Passes (Token-Efficient Analysis), 5. Severity Assignment, 6. Produce Compact Analysis Report, 7. Provide Next Actions, 8. Offer Remediation (+17 more)

### Community 13 - "markdown_sections.py"
Cohesion: 0.13
Nodes (8): _anchor(), _link_labels(), _main(), replace_section(), SectionCandidate, SectionDiagnostic, SectionReplacementError, validate_section_selector()

### Community 14 - "tauri.conf.json"
Cohesion: 0.11
Nodes (18): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+10 more)

### Community 15 - "Execution Steps"
Cohesion: 0.12
Nodes (15): 1. Initialize Convergence Context, 2. Load Artifacts (Progressive Disclosure), 3. Build the Intent Inventory, 4. Assess the Codebase and Classify Findings, 5. Assign Severity, 6. Present the In-Session Findings Summary, 7. Append Convergence Tasks (or report converged), 8. Provide Next Actions (Handoff) (+7 more)

### Community 16 - "Feature Specification: [FEATURE NAME]"
Cohesion: 0.15
Nodes (12): Assumptions, Edge Cases, Feature Specification: [FEATURE NAME], Functional Requirements, Key Entities *(include if feature involves data)*, Measurable Outcomes, Requirements *(mandatory)*, Success Criteria *(mandatory)* (+4 more)

### Community 17 - "Core Principles"
Cohesion: 0.18
Nodes (10): Core Principles, Governance, [PRINCIPLE_1_NAME], [PRINCIPLE_2_NAME], [PRINCIPLE_3_NAME], [PRINCIPLE_4_NAME], [PRINCIPLE_5_NAME], [PROJECT_NAME] Constitution (+2 more)

### Community 18 - "Core Principles"
Cohesion: 0.18
Nodes (10): Core Principles, Governance, [PRINCIPLE_1_NAME], [PRINCIPLE_2_NAME], [PRINCIPLE_3_NAME], [PRINCIPLE_4_NAME], [PRINCIPLE_5_NAME], [PROJECT_NAME] Constitution (+2 more)

### Community 19 - "speckit-plan/SKILL.md"
Cohesion: 0.18
Nodes (10): Completion Report, Done When, Key rules, Mandatory Post-Execution Hooks, Outline, Phase 0: Outline & Research, Phase 1: Design & Contracts, Phases (+2 more)

### Community 20 - "speckit-specify/SKILL.md"
Cohesion: 0.18
Nodes (10): Completion Report, Done When, For AI Generation, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, Quick Guidelines, Section Requirements (+2 more)

### Community 21 - "speckit-tasks/SKILL.md"
Cohesion: 0.18
Nodes (10): Checklist Format (REQUIRED), Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Phase Structure, Pre-Execution Checks, Task Generation Rules (+2 more)

### Community 22 - "Jira Desktop (Tauri 2 + Rust)"
Cohesion: 0.20
Nodes (9): Chạy nhanh, Các màn, Cấu trúc mã, Cửa sổ desktop, Ghi chú phát triển, Hoàn tác, Jira Desktop (Tauri 2 + Rust), Jira REST dùng trong app (+1 more)

### Community 23 - "Implementation Plan: [FEATURE]"
Cohesion: 0.22
Nodes (8): Complexity Tracking, Constitution Check, Documentation (this feature), Implementation Plan: [FEATURE], Project Structure, Source Code (repository root), Summary, Technical Context

### Community 24 - "speckit-checklist/SKILL.md"
Cohesion: 0.25
Nodes (7): Anti-Examples: What NOT To Do, Checklist Purpose: "Unit Tests for English", Example Checklist Types & Sample Items, Execution Steps, Post-Execution Checks, Pre-Execution Checks, User Input

### Community 25 - "speckit-clarify/SKILL.md"
Cohesion: 0.29
Nodes (6): Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, User Input

### Community 26 - "speckit-implement/SKILL.md"
Cohesion: 0.29
Nodes (6): Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, User Input

### Community 27 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 28 - "speckit-constitution/SKILL.md"
Cohesion: 0.33
Nodes (5): Outline, Post-Execution Checks, Pre-Execution Checks, Scope Guard, User Input

### Community 29 - "[CHECKLIST TYPE] Checklist: [FEATURE NAME]"
Cohesion: 0.40
Nodes (4): [Category 1], [Category 2], [CHECKLIST TYPE] Checklist: [FEATURE NAME], Notes

## Knowledge Gaps
- **7 isolated node(s):** `jira-desktop`, `ModeState`, `Sprint Calendar View`, `Login Screen (Jira URL + Personal Access Token)`, `Tasks View (status/day/sprint grouping, task/sub-task filter)` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 267 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `now_local()` connect `util.rs` to `lib.rs`, `jira.rs`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Are the 25 inferred relationships involving `AppState` (e.g. with `apply_autostart()` and `cmd_add_log()`) actually correct?**
  _`AppState` has 25 INFERRED edges - model-reasoned connections that need verification._
- **What connects `jira-desktop`, `ModeState`, `Sprint Calendar View` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UI Screens, Modals, Font License` be split into smaller, more focused modules?**
  _Cohesion score 0.1368421052631579 - nodes in this community are weakly interconnected._
- **Why does `DataPayload` connect `model.rs` to `lib.rs`, `jira.rs`, `util.rs`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Are the 12 inferred relationships involving `DataPayload` (e.g. with `cmd_login()` and `cmd_login_demo()`) actually correct?**
  _`DataPayload` has 12 INFERRED edges - model-reasoned connections that need verification._
- **Should `design/app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06296296296296296 - nodes in this community are weakly interconnected._