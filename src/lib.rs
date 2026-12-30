//! Jira Desktop — ứng dụng desktop (Tauri 2 + Rust) để log work lên Jira.

mod autostart;
mod demo;
mod dpapi;
mod jira;
mod model;
mod shortcut;
mod state;
mod util;

use model::*;
use state::*;
use util::now_local;
use std::sync::Arc;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_notification::NotificationExt;

const EV_REMIND: &str = "reminder-due";
const EV_HOTKEY_REMIND: &str = "hotkey-remind";

// ------------------------------------------------------------------ helpers cửa sổ

fn show_main_window(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn focus_editor(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        if let Ok(min) = w.is_minimized() {
            if min {
                let _ = w.unminimize();
            }
        }
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Đăng ký phím tắt toàn cục. Trả Err(message) nếu không đăng ký được.
fn register_hotkey(app: &AppHandle, combo: &str) -> Result<(), String> {
    let _ = app.global_shortcut().unregister_all();
    if combo.trim().is_empty() {
        return Ok(());
    }
    let sc = shortcut::combo_to_shortcut(combo)
        .ok_or_else(|| format!("Tổ hợp \"{combo}\" chưa hỗ trợ — dùng Ctrl/Alt + một phím (ví dụ Ctrl+Alt+L)."))?;
    app.global_shortcut()
        .on_shortcut(sc.as_str(), move |handle, _sc, ev| {
            if ev.state() == ShortcutState::Pressed {
                let _ = focus_editor(handle);
                let _ = handle.emit(EV_HOTKEY_REMIND, ());
            }
        })
        .map_err(|e| format!("Không đăng ký được phím tắt {combo}: {e}"))
}

fn current_hotkey(state: &AppState) -> String {
    let inner = state.inner.lock().unwrap();
    inner
        .current()
        .map(|m| m.settings.reminder.hotkey.clone())
        .unwrap_or_default()
}

fn apply_autostart(state: &AppState) {
    let inner = state.inner.lock().unwrap();
    let on = inner
        .current()
        .map(|m| m.settings.reminder.on)
        .unwrap_or(false);
    drop(inner);
    let _ = autostart::set_autostart(on);
}

// ------------------------------------------------------------------ commands

#[tauri::command]
fn cmd_boot(state: State<'_, Arc<AppState>>) -> BootPayload {
    let inner = state.inner.lock().unwrap();
    BootPayload {
        auth: auth_info(&inner),
        data: current_payload(&inner),
    }
}

#[tauri::command]
async fn cmd_login(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    url: String,
    token: String,
    insecure: bool,
) -> Result<DataPayload, String> {
    let data = login_jira(&state, &url, &token, insecure).await?;
    let _ = register_hotkey(&app, &current_hotkey(&state));
    apply_autostart(&state);
    let _ = app.emit("reminder-changed", ());
    Ok(data)
}

#[tauri::command]
fn cmd_login_demo(app: AppHandle, state: State<'_, Arc<AppState>>) -> DataPayload {
    let data = enter_demo(&state);
    let _ = register_hotkey(&app, &current_hotkey(&state));
    apply_autostart(&state);
    let _ = app.emit("reminder-changed", ());
    data
}

#[tauri::command]
fn cmd_reset_demo(app: AppHandle, state: State<'_, Arc<AppState>>) -> DataPayload {
    let data = reset_demo(&state);
    let _ = register_hotkey(&app, &current_hotkey(&state));
    apply_autostart(&state);
    let _ = app.emit("reminder-changed", ());
    data
}

#[tauri::command]
fn cmd_logout(app: AppHandle, state: State<'_, Arc<AppState>>) -> Result<(), String> {
    logout(&state);
    let _ = app.global_shortcut().unregister_all();
    let _ = autostart::set_autostart(false);
    let _ = app.emit("reminder-changed", ());
    Ok(())
}

#[tauri::command]
async fn cmd_sync(state: State<'_, Arc<AppState>>) -> Result<DataPayload, String> {
    sync_now(&state).await
}

#[tauri::command]
async fn cmd_add_log(
    state: State<'_, Arc<AppState>>,
    issue: String,
    date: String,
    started: String,
    seconds: i64,
    comment: String,
) -> Result<MutationResult, String> {
    add_log(&state, &issue, &date, &started, seconds, &comment).await
}

#[tauri::command]
async fn cmd_update_log(
    state: State<'_, Arc<AppState>>,
    id: String,
    date: String,
    started: String,
    seconds: i64,
    comment: String,
) -> Result<MutationResult, String> {
    update_log(&state, &id, &date, &started, seconds, &comment).await
}

#[tauri::command]
async fn cmd_delete_log(state: State<'_, Arc<AppState>>, id: String) -> Result<MutationResult, String> {
    delete_log(&state, &id).await
}

#[tauri::command]
fn cmd_restore_log(state: State<'_, Arc<AppState>>, worklog: Worklog) -> Result<MutationResult, String> {
    restore_log(&state, worklog)
}

#[tauri::command]
async fn cmd_create_subtask(
    state: State<'_, Arc<AppState>>,
    parent: String,
    summary: String,
    estimate_seconds: i64,
) -> Result<MutationResult, String> {
    create_subtask(&state, &parent, &summary, estimate_seconds).await
}

#[tauri::command]
async fn cmd_delete_subtask(
    state: State<'_, Arc<AppState>>,
    key: String,
) -> Result<MutationResult, String> {
    delete_subtask(&state, &key).await
}

#[tauri::command]
async fn cmd_set_status(
    state: State<'_, Arc<AppState>>,
    keys: Vec<String>,
    status: String,
) -> Result<StatusResult, String> {
    set_status(&state, &keys, &status).await
}

#[tauri::command]
async fn cmd_restore_status(
    state: State<'_, Arc<AppState>>,
    items: Vec<RestoreStatus>,
) -> Result<StatusResult, String> {
    restore_status(&state, &items).await
}

#[tauri::command]
fn cmd_save_note(
    state: State<'_, Arc<AppState>>,
    text: String,
    prefix: String,
    sprint: Option<i64>,
    seconds: Option<i64>,
) -> Result<MutationResult, String> {
    save_note(&state, &text, &prefix, sprint, seconds)
}

#[tauri::command]
fn cmd_restore_note(state: State<'_, Arc<AppState>>, note: Note) -> Result<MutationResult, String> {
    restore_note(&state, note)
}

#[tauri::command]
fn cmd_delete_note(state: State<'_, Arc<AppState>>, id: String) -> Result<MutationResult, String> {
    delete_note(&state, &id)
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
async fn cmd_assign_note(
    state: State<'_, Arc<AppState>>,
    note_id: String,
    parent: String,
    prefix: String,
    name: String,
    log: bool,
    seconds: i64,
) -> Result<MutationResult, String> {
    assign_note(&state, &note_id, &parent, &prefix, &name, log, seconds).await
}

#[tauri::command]
fn cmd_save_settings(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    settings: Settings,
) -> Result<SettingsResult, String> {
    let prev_hotkey = current_hotkey(&state);
    let prev_on = {
        let inner = state.inner.lock().unwrap();
        inner
            .current()
            .map(|m| m.settings.reminder.on)
            .unwrap_or(false)
    };
    let mut res = save_settings(&state, settings)?;
    // Phím tắt: đăng ký combo mới; nếu hỏng thì trả về combo cũ.
    let new_hotkey = res.settings.reminder.hotkey.clone();
    if new_hotkey != prev_hotkey {
        if let Err(e) = register_hotkey(&app, &new_hotkey) {
            let _ = register_hotkey(&app, &prev_hotkey);
            {
                let mut inner = state.inner.lock().unwrap();
                if let Some(m) = inner.current_mut() {
                    m.settings.reminder.hotkey = prev_hotkey.clone();
                }
                if let Ok(d) = current_payload(&inner).ok_or("Chưa có dữ liệu.".to_string()) {
                    res.data = d;
                }
                let _ = save_config(&state.dir, &inner.config);
            }
            res.settings.reminder.hotkey = prev_hotkey;
            res.hotkey_error = Some(e);
        }
    }
    if res.settings.reminder.on != prev_on {
        apply_autostart(&state);
    }
    // Lịch nhắc đổi (giờ, chế độ, ngày làm việc…) → tính lại lần nhắc tới ngay.
    {
        let mut inner = state.inner.lock().unwrap();
        inner.reminder_guard = None;
    }
    let _ = app.emit("reminder-changed", ());
    Ok(res)
}

#[tauri::command]
fn cmd_set_sprint_dates(
    state: State<'_, Arc<AppState>>,
    sprint_id: i64,
    start: Option<String>,
    end: Option<String>,
) -> Result<DataPayload, String> {
    set_sprint_dates(&state, sprint_id, start.as_deref(), end.as_deref())
}

#[tauri::command]
fn cmd_next_reminder(state: State<'_, Arc<AppState>>) -> Option<i64> {
    let inner = state.inner.lock().unwrap();
    let m = inner.current()?;
    let now = now_local();
    state::seconds_until_next(&m.settings, now)
}

#[tauri::command]
fn cmd_open_external(url: String) -> Result<(), String> {
    tauri_plugin_opener::open_url(&url, None::<&str>).map_err(|e| e.to_string())
}

// ------------------------------------------------------------------ vòng lặp nhắc log

fn fire_reminder(app: &AppHandle, state: &AppState) {
    let can_fire = {
        let inner = state.inner.lock().unwrap();
        inner
            .current()
            .map(|m| m.settings.reminder.on)
            .unwrap_or(false)
    };
    if !can_fire {
        return;
    }
    let _ = app
        .notification()
        .builder()
        .title("Jira Desktop — Nhắc log")
        .body("Bạn vừa làm gì? Mở app để ghi lại công việc.")
        .show();
    show_main_window(app);
    let _ = app.emit(EV_REMIND, ());
}

fn spawn_reminder_loop(app: AppHandle, state: Arc<AppState>, rt: &tokio::runtime::Handle) {
    rt.spawn(async move {
        let mut ticker = tokio::time::interval(std::time::Duration::from_secs(1));
        loop {
            ticker.tick().await;
            let due = {
                let mut inner = state.inner.lock().unwrap();
                if !inner.is_logged_in() {
                    continue;
                }
                let now = now_local();
                let settings = match inner.current() {
                    Some(m) => m.settings.clone(),
                    None => continue,
                };
                if !settings.reminder.on {
                    inner.reminder_guard = None;
                    continue;
                }
                if inner.reminder_guard.is_none() {
                    inner.reminder_guard = Some(ReminderGuard {
                        next_at: next_reminder_at(&settings, now),
                        last_fired: None,
                    });
                }
                let guard = inner.reminder_guard.as_mut().unwrap();
                let mut fire = false;
                if let Some(nx) = guard.next_at {
                    if now >= nx && guard.last_fired != Some(nx) {
                        guard.last_fired = Some(nx);
                        guard.next_at =
                            next_reminder_at(&settings, now + time::Duration::seconds(1));
                        fire = true;
                    }
                }
                if guard.next_at.is_none() {
                    guard.next_at = next_reminder_at(&settings, now);
                }
                fire
            };
            if due {
                fire_reminder(&app, &state);
            }
        }
    });
}

// ------------------------------------------------------------------ chạy app

pub fn run() {
    let rt = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(4)
        .enable_all()
        .build()
        .expect("tokio runtime");
    let rt_handle = rt.handle().clone();

    // Thư mục dữ liệu: %APPDATA%\vn.jiradesktop.app (đặt qua env để dev/test tách biệt)
    let dir = std::env::var_os("JIRA_DESKTOP_DATA_DIR")
        .map(std::path::PathBuf::from)
        .or_else(|| {
            std::env::var_os("APPDATA")
                .map(|p| std::path::PathBuf::from(p).join("vn.jiradesktop.app"))
        })
        .unwrap_or_else(|| std::path::PathBuf::from("data"));
    let _ = std::fs::create_dir_all(&dir);
    let state = Arc::new(AppState::new(dir));
    let state_setup = state.clone();
    let state_manage = state.clone();

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|_app, _sc, _ev| {})
                .build(),
        )
        .manage(state_manage)
        .setup(move |app| {
            // Cửa sổ chính: viền ẩn để dùng titlebar tự vẽ trong HTML, kéo cửa sổ bằng data-tauri-drag-region.
            let win = tauri::WebviewWindowBuilder::new(
                app,
                "main",
                tauri::WebviewUrl::App("index.html".into()),
            )
            .title("Jira Desktop")
            .inner_size(1280.0, 780.0)
            .min_inner_size(1024.0, 640.0)
            .decorations(false)
            .shadow(true)
            .center()
            .disable_drag_drop_handler()
            .background_color(tauri::window::Color(255, 255, 255, 255))
            .build()?;

            // Đóng cửa sổ → ẩn xuống khay để nhắc log vẫn chạy; thoát hẳn qua menu khay.
            let win_for_close = win.clone();
            win.on_window_event(move |event| {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = win_for_close.hide();
                }
            });

            // Menu khay hệ thống
            let m_show =
                MenuItem::with_id(app, "tray-show", "Mở Jira Desktop", true, None::<&str>)?;
            let m_remind =
                MenuItem::with_id(app, "tray-remind", "Ghi chú nhanh…", true, None::<&str>)?;
            let m_quit = MenuItem::with_id(app, "tray-quit", "Thoát", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[
                    &m_show,
                    &m_remind,
                    &PredefinedMenuItem::separator(app)?,
                    &m_quit,
                ],
            )?;
            let mut tray = TrayIconBuilder::with_id("main")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("Jira Desktop")
                .on_menu_event(|app, ev| match ev.id().as_ref() {
                    "tray-show" => show_main_window(app),
                    "tray-remind" => {
                        focus_editor(app);
                        let _ = app.emit(EV_HOTKEY_REMIND, ());
                    }
                    "tray-quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, ev| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = ev
                    {
                        show_main_window(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon().cloned() {
                tray = tray.icon(icon);
            }
            tray.build(app)?;

            // Đăng ký phím tắt + autostart theo cài đặt hiện tại
            let s = state_setup.as_ref();
            let _ = register_hotkey(app.handle(), &current_hotkey(s));
            apply_autostart(s);
            spawn_reminder_loop(app.handle().clone(), state_setup.clone(), &rt_handle);
            show_main_window(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            cmd_boot,
            cmd_login,
            cmd_login_demo,
            cmd_reset_demo,
            cmd_logout,
            cmd_sync,
            cmd_add_log,
            cmd_update_log,
            cmd_delete_log,
            cmd_restore_log,
            cmd_create_subtask,
            cmd_delete_subtask,
            cmd_set_status,
            cmd_restore_status,
            cmd_save_note,
            cmd_restore_note,
            cmd_delete_note,
            cmd_assign_note,
            cmd_save_settings,
            cmd_set_sprint_dates,
            cmd_next_reminder,
            cmd_open_external,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|_app_handle, _event| {});
    drop(rt);
}
