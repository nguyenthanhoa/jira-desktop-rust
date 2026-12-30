use std::sync::atomic::{AtomicU64, Ordering};
use time::{Date, Duration, Month, OffsetDateTime, Weekday};

static SEQ: AtomicU64 = AtomicU64::new(0);

pub fn now_local() -> OffsetDateTime {
    OffsetDateTime::now_local().unwrap_or_else(|_| OffsetDateTime::now_utc())
}

pub fn fmt_date(d: Date) -> String {
    format!("{:04}-{:02}-{:02}", d.year(), u8::from(d.month()), d.day())
}

pub fn parse_date(s: &str) -> Option<Date> {
    if s.len() < 10 {
        return None;
    }
    let y: i32 = s.get(0..4)?.parse().ok()?;
    let m: u8 = s.get(5..7)?.parse().ok()?;
    let d: u8 = s.get(8..10)?.parse().ok()?;
    Date::from_calendar_date(y, Month::try_from(m).ok()?, d).ok()
}

pub fn add_days(d: Date, n: i64) -> Date {
    d + Duration::days(n)
}

pub fn today_str() -> String {
    fmt_date(now_local().date())
}

pub fn hhmm_now() -> String {
    let n = now_local();
    format!("{:02}:{:02}", n.hour(), n.minute())
}

pub fn parse_hm(s: &str) -> Option<(u8, u8)> {
    let mut it = s.trim().split(':');
    let h: u8 = it.next()?.trim().parse().ok()?;
    let m: u8 = it.next()?.trim().parse().ok()?;
    if h > 23 || m > 59 {
        return None;
    }
    Some((h, m))
}

pub fn is_weekend(d: Date) -> bool {
    matches!(d.weekday(), Weekday::Saturday | Weekday::Sunday)
}

/// Sinh id cục bộ duy nhất dạng `w<ms><n>`.
pub fn gen_id(prefix: &str) -> String {
    let ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let n = SEQ.fetch_add(1, Ordering::Relaxed);
    if n == 0 {
        format!("{prefix}{ms}")
    } else {
        format!("{prefix}{ms}{n}")
    }
}

pub fn initials(name: &str) -> String {
    let mut out = String::new();
    for part in name.split_whitespace() {
        if let Some(c) = part.chars().next() {
            out.extend(c.to_uppercase());
        }
        if out.chars().count() >= 2 {
            break;
        }
    }
    if out.is_empty() {
        "JD".into()
    } else {
        out
    }
}

pub fn local_offset_str() -> String {
    let off = now_local().offset();
    let total = off.whole_seconds() / 60;
    let sign = if total >= 0 { '+' } else { '-' };
    let a = total.abs();
    format!("{}{:02}{:02}", sign, a / 60, a % 60)
}

/// Định dạng `started` cho Jira worklog: `YYYY-MM-DDTHH:MM:00.000+0700`.
pub fn jira_started(date: &str, hhmm: &str) -> String {
    format!("{}T{}:00.000{}", date, hhmm, local_offset_str())
}

/// Ước tính Jira dạng `1h 30m`, `2h`.
pub fn jira_estimate(seconds: i64) -> String {
    let total_min = (seconds.max(0) + 30) / 60;
    let h = total_min / 60;
    let m = total_min % 60;
    match (h, m) {
        (0, m) => format!("{m}m"),
        (h, 0) => format!("{h}h"),
        (h, m) => format!("{h}h {m}m"),
    }
}

/// Làm tròn giờ (từ giây) tới 2 chữ số thập phân.
pub fn secs_to_hours(secs: i64) -> f64 {
    (secs as f64 / 3600.0 * 100.0).round() / 100.0
}
