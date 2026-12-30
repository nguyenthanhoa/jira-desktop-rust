//! Dữ liệu minh hoạ cho chế độ Demo — mô phỏng design/data.js nhưng lấy ngày động
//! (hôm nay thật) để app luôn có dữ liệu quanh ngày hiện tại.

use crate::model::*;
use crate::util::{add_days, fmt_date, now_local};

pub fn demo_statuses() -> Vec<Status> {
    vec![
        Status { id: "todo".into(), name: "Cần làm".into(), color: "#8a93a6".into() },
        Status { id: "doing".into(), name: "Đang làm".into(), color: "#2563eb".into() },
        Status { id: "waiting".into(), name: "Đang chờ".into(), color: "#c2831a".into() },
        Status { id: "done".into(), name: "Xong".into(), color: "#1f9d63".into() },
    ]
}

pub struct DemoBuild {
    pub today: String,
    pub state: ModeState,
}

pub fn build_demo() -> DemoBuild {
    let today_date = now_local().date();
    let today = fmt_date(today_date);
    let weekday = today_date.weekday().number_days_from_monday() as i64; // 0 = Mon
    // Tuesday 29/12/2026 in the mock is a Tuesday; map relative offsets onto the real today.
    let base = today_date; // today
    // helper: date string offset in days from today
    let d = |n: i64| fmt_date(add_days(base, n));

    let projects = vec![
        Project { key: "OPS".into(), name: "Vận hành bán hàng".into() },
        Project { key: "PAY".into(), name: "Thanh toán & đối soát".into() },
        Project { key: "APP".into(), name: "App đại lý".into() },
        Project { key: "HR".into(), name: "Nhân sự".into() },
    ];

    // Sprints around today: a closed sprint (2 weeks before), the active sprint containing today,
    // and a future sprint.
    let active_start = add_days(base, -8); // starts ~a week ago
    let active_end = add_days(base, 10);
    let closed_start = add_days(active_start, -14);
    let closed_end = add_days(active_start, -3);
    let future_start = add_days(active_end, 3);
    let future_end = add_days(future_start, 11);
    let sprints = vec![
        Sprint { id: 41, project: "OPS".into(), name: "Sprint 41".into(), start: fmt_date(closed_start), end: fmt_date(closed_end), state: "closed".into() },
        Sprint { id: 42, project: "OPS".into(), name: "Sprint 42".into(), start: fmt_date(active_start), end: fmt_date(active_end), state: "active".into() },
        Sprint { id: 43, project: "OPS".into(), name: "Sprint 43".into(), start: fmt_date(future_start), end: fmt_date(future_end), state: "future".into() },
    ];

    let issues = vec![
        Issue { key: "OPS-214".into(), summary: "Sửa lỗi in hoá đơn khi áp mã giảm giá".into(), status: "doing".into(), sprint: Some(42), estimate: 20.0, jira_status: String::new() },
        Issue { key: "PAY-87".into(), summary: "Đối soát giao dịch lệch trên cổng VNPGate".into(), status: "doing".into(), sprint: Some(42), estimate: 20.0, jira_status: String::new() },
        Issue { key: "OPS-231".into(), summary: "Thêm cột \"Kho xuất\" vào báo cáo tồn".into(), status: "doing".into(), sprint: Some(42), estimate: 13.0, jira_status: String::new() },
        Issue { key: "APP-312".into(), summary: "Màn hình lịch sử đơn hàng cho đại lý".into(), status: "waiting".into(), sprint: Some(42), estimate: 24.0, jira_status: String::new() },
        Issue { key: "PAY-95".into(), summary: "Báo cáo phí giao dịch theo đại lý".into(), status: "waiting".into(), sprint: Some(42), estimate: 8.0, jira_status: String::new() },
        Issue { key: "PAY-99".into(), summary: "Tổng hợp phí theo kênh thanh toán".into(), status: "waiting".into(), sprint: Some(42), estimate: 6.0, jira_status: String::new() },
        Issue { key: "HR-56".into(), summary: "Tính thưởng Tết theo hệ số KPI".into(), status: "todo".into(), sprint: Some(42), estimate: 12.0, jira_status: String::new() },
        Issue { key: "APP-305".into(), summary: "Đăng nhập qua tài khoản Microsoft 365".into(), status: "todo".into(), sprint: Some(42), estimate: 8.0, jira_status: String::new() },
        Issue { key: "OPS-226".into(), summary: "Thêm bộ lọc \"Hết hàng\" ở màn tồn kho".into(), status: "todo".into(), sprint: Some(42), estimate: 3.0, jira_status: String::new() },
        Issue { key: "APP-318".into(), summary: "Hiện mã đại lý trên phiếu xuất".into(), status: "todo".into(), sprint: Some(42), estimate: 2.0, jira_status: String::new() },
        Issue { key: "OPS-240".into(), summary: "Viết tài liệu API xuất kho".into(), status: "todo".into(), sprint: None, estimate: 4.0, jira_status: String::new() },
        Issue { key: "PAY-79".into(), summary: "Tách cron đối soát theo ngày".into(), status: "done".into(), sprint: Some(41), estimate: 64.0, jira_status: String::new() },
        Issue { key: "OPS-198".into(), summary: "Tối ưu query danh sách phiếu xuất".into(), status: "done".into(), sprint: Some(41), estimate: 112.0, jira_status: String::new() },
        Issue { key: "APP-298".into(), summary: "Lỗi font tiếng Việt trên PDF hoá đơn".into(), status: "done".into(), sprint: Some(41), estimate: 40.0, jira_status: String::new() },
    ];

    let subtasks = vec![
        Subtask { key: "OPS-214-1".into(), parent: "OPS-214".into(), summary: "dev: Viết lại hàm làm tròn tiền tip".into(), estimate: 8.0, status: "doing".into(), jira_status: String::new() },
        Subtask { key: "OPS-214-2".into(), parent: "OPS-214".into(), summary: "test: Kịch bản test mã giảm giá".into(), estimate: 4.0, status: "doing".into(), jira_status: String::new() },
        Subtask { key: "PAY-87-1".into(), parent: "PAY-87".into(), summary: "dev: Truy vấn giao dịch lệch theo ngày".into(), estimate: 10.0, status: "doing".into(), jira_status: String::new() },
        Subtask { key: "PAY-87-2".into(), parent: "PAY-87".into(), summary: "review: Đối chiếu báo cáo cổng VNPGate".into(), estimate: 3.0, status: "doing".into(), jira_status: String::new() },
        Subtask { key: "OPS-231-1".into(), parent: "OPS-231".into(), summary: "dev: Thêm cột Kho xuất vào báo cáo tồn".into(), estimate: 4.0, status: "doing".into(), jira_status: String::new() },
        Subtask { key: "APP-312-1".into(), parent: "APP-312".into(), summary: "dev: API lịch sử đơn hàng".into(), estimate: 16.0, status: "waiting".into(), jira_status: String::new() },
    ];

    let mut worklogs: Vec<Worklog> = Vec::new();
    let mut seq = 0i64;
    let mut add = |date: String, started: &str, issue: &str, hours: f64, comment: &str| {
        seq += 1;
        worklogs.push(Worklog {
            id: format!("w{seq}"),
            date,
            started: started.to_string(),
            issue: issue.to_string(),
            seconds: (hours * 3600.0).round() as i64,
            comment: comment.to_string(),
        });
    };

    // 22 working days before today: 8h/day maintenance entries.
    let mut i = 22i64;
    let mut workday_seen = 0i64;
    while workday_seen < 22 && i < 60 {
        let date = d(-i);
        if let Some(dt) = crate::util::parse_date(&date) {
            if !crate::util::is_weekend(dt) {
                match workday_seen % 3 {
                    0 => add(date.clone(), "09:00", "OPS-198", 8.0, ""),
                    1 => {
                        add(date.clone(), "09:00", "APP-298", 5.0, "");
                        add(date.clone(), "14:00", "OPS-198", 3.0, "");
                    }
                    _ => add(date.clone(), "09:00", "PAY-79", 8.0, ""),
                }
                workday_seen += 1;
            }
        }
        i += 1;
    }

    // Recent 3 weeks with more realistic logs, relative to today.
    let recent: &[(i64, &str, &str, f64, &str)] = &[
        (-18, "09:00", "OPS-198", 4.0, "Đo thời gian query trên dữ liệu thật."),
        (-18, "13:00", "APP-298", 4.0, ""),
        (-17, "09:00", "APP-298", 5.0, "Thiếu glyph ở font nhúng, đang tìm font thay."),
        (-17, "14:00", "OPS-198", 3.0, ""),
        (-16, "09:00", "APP-298", 4.0, "Đổi sang font Noto Sans, test trên 3 máy in."),
        (-16, "13:00", "OPS-198", 4.0, ""),
        (-15, "09:00", "OPS-198", 8.0, ""),
        (-14, "09:00", "OPS-198", 6.0, ""),
        (-14, "15:00", "PAY-79", 2.0, "Khảo sát cron hiện tại."),
        (-13, "09:00", "PAY-79", 8.0, ""),
        (-12, "09:00", "PAY-87", 3.0, "Lập danh sách giao dịch lệch tháng 11."),
        (-12, "14:00", "PAY-79", 5.0, ""),
        (-11, "09:00", "OPS-198", 2.0, "Chạy lại bộ test sau khi thêm index."),
        (-11, "13:00", "PAY-87", 6.0, ""),
        (-10, "09:00", "OPS-198", 5.0, "Query còn 0,4s, chuyển sang review."),
        (-10, "14:00", "PAY-79", 3.0, ""),
        (-8, "09:00", "PAY-87-1", 8.0, ""),
        (-7, "09:00", "PAY-87-1", 6.0, "Nghỉ chiều."),
        (-6, "09:00", "OPS-214", 4.0, "Tái hiện lỗi ở UAT."),
        (-6, "13:00", "PAY-87-1", 4.0, ""),
        (-5, "09:00", "OPS-214", 8.0, ""),
        (-4, "09:00", "OPS-214-1", 5.0, "Viết lại hàm tính thuế."),
        (-4, "14:00", "APP-312", 3.0, "Phác thảo API lịch sử đơn."),
        (-3, "09:00", "APP-312-1", 8.0, ""),
        (-2, "10:00", "APP-312-1", 6.0, "Hoàn thiện màn chi tiết, chuyển cho QA."),
        (-2, "16:00", "OPS-231", 2.0, "Khảo sát báo cáo tồn."),
        (-1, "09:00", "OPS-231-1", 5.0, "Thêm cột Kho xuất, còn phần export Excel."),
        (-1, "14:30", "PAY-95", 3.0, "Viết query phí theo đại lý."),
        (0, "09:00", "OPS-214-1", 2.0, "Sửa xong phần làm tròn tiền tip, đang viết test."),
        (0, "11:30", "PAY-87-2", 3.0, "Tìm ra 12 giao dịch lệch do trùng mã đơn ở VNPGate."),
    ];
    for (off, started, issue, hours, comment) in recent {
        let date = d(*off);
        if let Some(dt) = crate::util::parse_date(&date) {
            // Keep demo data off weekends for clarity.
            if !crate::util::is_weekend(dt) {
                add(date, started, issue, *hours, comment);
            }
        }
    }

    let prefix_notes = |id: &str, off: i64, time: &str, text: &str, prefix: &str, seconds: Option<i64>| Note {
        id: id.into(),
        date: d(off),
        time: time.into(),
        text: text.into(),
        prefix: prefix.into(),
        sprint: Some(42),
        seconds,
    };
    let notes = vec![
        prefix_notes("n1", 0, "10:12", "Họp sprint review với team PAY, chốt phạm vi báo cáo phí", "", None),
        prefix_notes("n2", 0, "11:47", "Xoá log debug ở cron đối soát, gộp 2 hàm ghi DB", "dev", Some(1800)),
        prefix_notes("n3", -1, "16:05", "Cần kiểm tra múi giờ khi POST worklog lên Jira", "", None),
    ];

    let settings = Settings {
        default_project: "OPS".into(),
        reminder: Reminder::default(),
        prefixes: vec!["dev".into(), "test".into(), "docs".into(), "review".into()],
        default_prefix: String::new(),
        sprint_source: "auto".into(),
        board: Board { id: 82, name: "OPS Scrum".into() },
    };

    let synced = now_local();
    let synced_at = format!("{:02}:{:02}", synced.hour(), synced.minute());

    let _ = weekday;

    let today_year = today.get(0..4).and_then(|y| y.parse::<i32>().ok()).unwrap_or(2026);    let jan1 = format!("{today_year}-01-01");
    let next_jan1 = if jan1.as_str() > today.as_str() {
        jan1
    } else {
        format!("{}-01-01", today_year + 1)
    };

    ModeState {
        server: String::new(),
        statuses: demo_statuses(),
        dataset: Dataset {
            projects,
            sprints,
            issues,
            subtasks,
            worklogs,
            holidays: vec![Holiday {
                date: next_jan1,
                name: "Tết Dương lịch".into(),
            }],
        },
        notes,
        settings,
        synced_at,
        sprint_overrides: Default::default(),
        demo_date: today.clone(),
        inited: true,
    }
    .into_build(today)
}

impl ModeState {
    fn into_build(self, today: String) -> DemoBuild {
        DemoBuild { today, state: self }
    }
}
