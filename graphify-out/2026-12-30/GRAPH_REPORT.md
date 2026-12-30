# Graph Report - jira-desktop-rust  (2026-12-29)

## Corpus Check
- Corpus is ~26,356 words - fits in a single context window. You may not need a graph.

## Summary
- 104 nodes · 231 edges · 13 communities (10 shown, 3 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.85)
- Token cost: 130,411 input · 0 output

## Community Hubs (Navigation)
- UI Screens, Modals, Font License
- Calendar, Task & Worklog Rendering
- Actions, Modals & Toasts
- Popup Openers & App Sync
- Settings, Notes, Reminder Scheduling
- Log Form & Day Panel
- Quick Log Task Picker
- Log Form Task Combobox
- Custom Tooltip
- Shared Date Picker Logic
- Quick Log Popup Controls

## God Nodes (most connected - your core abstractions)
1. `fmtDur()` - 22 edges
2. `renderLog()` - 11 edges
3. `renderTasks()` - 11 edges
4. `show()` - 10 edges
5. `showToast()` - 9 edges
6. `doAssign()` - 9 edges
7. `afterLogChange()` - 9 edges
8. `renderSide()` - 8 edges
9. `Desktop App Shell (titlebar + sidebar + main)` - 8 edges
10. `renderDay()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `Jira Desktop UI Prototype` --references--> `Public Sans Font Project`  [EXTRACTED]
  design/index.html → design/OFL.txt
- `Jira Desktop UI Prototype` --references--> `SIL Open Font License 1.1 (OFL.txt)`  [EXTRACTED]
  design/index.html → design/OFL.txt

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Log-Time Entry Flow Across Views and Modals** — design_index_html_quick_log, design_index_html_quick_log_modal, design_index_html_logwork_modal, design_index_html_date_picker [EXTRACTED 1.00]
- **Reminder Note to Sub-task Assignment Pipeline** — design_index_html_reminder_modal, design_index_html_notes_view, design_index_html_assign_modal, design_index_html_new_subtask_modal, design_index_html_subtask_prefix [EXTRACTED 1.00]

## Communities (13 total, 3 thin omitted)

### Community 0 - "UI Screens, Modals, Font License"
Cohesion: 0.14
Nodes (18): Desktop App Shell (titlebar + sidebar + main), Assign Note to Sub-task Modal, Sprint Calendar View, Shared Date Picker Popup, Login Screen (Jira URL + Personal Access Token), Log Work Modal, Create Sub-task Modal, Temporary Notes View (Ghi chu tam) (+10 more)

### Community 1 - "Calendar, Task & Worklog Rendering"
Cohesion: 0.22
Nodes (16): afterLogChange(), buildItems(), card(), deleteLog(), entryList(), fmtDur(), historyHtml(), renderCalendar() (+8 more)

### Community 2 - "Actions, Modals & Toasts"
Cohesion: 0.20
Nodes (14): applyStatus(), closeDatePicker(), closeModals(), closePops(), doLogWork(), doNewSub(), doQuickLog(), hideToast() (+6 more)

### Community 3 - "Popup Openers & App Sync"
Cohesion: 0.19
Nodes (5): openEditLog(), openLogWork(), openReminder(), renderRemindChips(), syncLw()

### Community 4 - "Settings, Notes, Reminder Scheduling"
Cohesion: 0.25
Nodes (11): addPrefix(), doAssign(), hmDate(), nextReminder(), renderLogin(), renderNotes(), renderSettings(), renderSide() (+3 more)

### Community 5 - "Log Form & Day Panel"
Cohesion: 0.29
Nodes (10): dayState(), pickIssue(), relLabel(), renderDateBtn(), renderDay(), renderLog(), renderPick(), setLogDate() (+2 more)

### Community 6 - "Quick Log Task Picker"
Cohesion: 0.40
Nodes (6): clearQlTask(), closeQlCombo(), pickQlTask(), qlResults(), renderQlCombo(), renderQlSub()

### Community 7 - "Log Form Task Combobox"
Cohesion: 0.67
Nodes (3): comboResults(), openCombo(), renderCombo()

### Community 8 - "Custom Tooltip"
Cohesion: 0.67
Nodes (3): hideTip(), placeTip(), showTip()

### Community 9 - "Shared Date Picker Logic"
Cohesion: 0.67
Nodes (3): openDatePicker(), positionDp(), renderDp()

## Knowledge Gaps
- **5 isolated node(s):** `Reserved Font Name`, `Login Screen (Jira URL + Personal Access Token)`, `Sprint Calendar View`, `Worklogs View`, `Tasks View (status/day/sprint grouping, task/sub-task filter)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 16 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `fmtDur()` connect `Calendar, Task & Worklog Rendering` to `Actions, Modals & Toasts`, `Popup Openers & App Sync`, `Settings, Notes, Reminder Scheduling`, `Log Form & Day Panel`, `Quick Log Popup Controls`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **What connects `Reserved Font Name`, `Login Screen (Jira URL + Personal Access Token)`, `Sprint Calendar View` to the rest of the system?**
  _5 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UI Screens, Modals, Font License` be split into smaller, more focused modules?**
  _Cohesion score 0.1368421052631579 - nodes in this community are weakly interconnected._