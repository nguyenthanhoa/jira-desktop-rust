//! Chuyển tổ hợp phím dạng "Ctrl+Alt+L" sang cú pháp của global-hotkey ("ctrl+alt+KeyL").

pub fn combo_to_shortcut(combo: &str) -> Option<String> {
    let parts: Vec<&str> = combo
        .split('+')
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .collect();
    if parts.len() < 2 {
        return None;
    }
    let key = *parts.last()?;
    let mut mods: Vec<&'static str> = Vec::new();
    for m in &parts[..parts.len() - 1] {
        match m.to_lowercase().as_str() {
            "ctrl" | "control" => mods.push("ctrl"),
            "alt" => mods.push("alt"),
            "shift" => mods.push("shift"),
            "meta" | "super" | "win" => mods.push("super"),
            _ => return None,
        }
    }
    if mods.is_empty() {
        return None;
    }
    // Chuẩn hoá thứ tự modifier: ctrl alt shift super
    let ordered: Vec<&str> = ["ctrl", "alt", "shift", "super"]
        .into_iter()
        .filter(|x| mods.contains(x))
        .collect();

    let key_token = key_token(key)?;
    Some(format!("{}+{}", ordered.join("+"), key_token))
}

fn key_token(key: &str) -> Option<String> {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return None;
    }
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() == 1 {
        let c = chars[0];
        if c.is_ascii_alphabetic() {
            return Some(format!("Key{}", c.to_ascii_uppercase()));
        }
        if c.is_ascii_digit() {
            return Some(format!("Digit{}", c));
        }
        let mapped = match c {
            ' ' => "Space",
            '-' => "Minus",
            '=' => "Equal",
            ',' => "Comma",
            '.' => "Period",
            '/' => "Slash",
            ';' => "Semicolon",
            '\'' => "Quote",
            '[' => "BracketLeft",
            ']' => "BracketRight",
            '\\' => "Backslash",
            '`' => "Backquote",
            _ => return None,
        };
        return Some(mapped.to_string());
    }
    let lower = trimmed.to_lowercase();
    let mapped = match lower.as_str() {
        "f1" | "f2" | "f3" | "f4" | "f5" | "f6" | "f7" | "f8" | "f9" | "f10" | "f11" | "f12"
        | "f13" | "f14" | "f15" | "f16" | "f17" | "f18" | "f19" | "f20" | "f21" | "f22" | "f23"
        | "f24" => return Some(lower.to_ascii_uppercase()),
        "space" => "Space",
        "enter" => "Enter",
        "tab" => "Tab",
        "escape" | "esc" => "Escape",
        "backspace" => "Backspace",
        "delete" | "del" => "Delete",
        "insert" | "ins" => "Insert",
        "home" => "Home",
        "end" => "End",
        "pageup" => "PageUp",
        "pagedown" => "PageDown",
        "up" | "arrowup" => "ArrowUp",
        "down" | "arrowdown" => "ArrowDown",
        "left" | "arrowleft" => "ArrowLeft",
        "right" | "arrowright" => "ArrowRight",
        "pause" => "Pause",
        "printscreen" => "PrintScreen",
        "capslock" => "CapsLock",
        "numlock" => "NumLock",
        "scrolllock" => "ScrollLock",
        _ => return None,
    };
    Some(mapped.to_string())
}
