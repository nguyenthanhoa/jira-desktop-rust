//! Bật/tắt khởi động cùng Windows qua khoá Run của HKCU.

#[cfg(windows)]
pub fn set_autostart(enabled: bool) -> std::io::Result<()> {
    if cfg!(debug_assertions) {
        // Bản dev: không ghi registry để tránh trỏ tới target/debug; bản release mới đăng ký thật.
        return Ok(());
    }
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let path = r"Software\Microsoft\Windows\CurrentVersion\Run";
    if enabled {
        let (key, _) = hkcu.create_subkey(path)?;
        let exe = std::env::current_exe()?;
        let value = format!("\"{}\"", exe.display());
        key.set_value("JiraDesktop", &value)?;
    } else if let Ok(key) = hkcu.open_subkey_with_flags(path, winreg::enums::KEY_SET_VALUE) {
        let _ = key.delete_value("JiraDesktop");
    }
    Ok(())
}

#[cfg(not(windows))]
pub fn set_autostart(_enabled: bool) -> std::io::Result<()> {
    Ok(())
}
