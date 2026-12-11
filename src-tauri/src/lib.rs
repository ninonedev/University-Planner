#[tauri::command]
fn fetch_webcal_ics(url: String) -> Result<String, String> {
  let trimmed = url.trim();
  let normalized = if let Some(rest) = trimmed.strip_prefix("webcal://") {
    format!("https://{}", rest)
  } else if let Some(rest) = trimmed.strip_prefix("webcals://") {
    format!("https://{}", rest)
  } else {
    trimmed.to_string()
  };

  if !normalized.starts_with("https://") && !normalized.starts_with("http://") {
    return Err("Invalid calendar URL. Must start with https://, http://, or webcal://".to_string());
  }

  let output = std::process::Command::new("curl")
    .args([
      "-fsSL",
      "--max-time",
      "20",
      "-A",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) UniPlanner/1.0",
      &normalized,
    ])
    .output()
    .map_err(|e| format!("Failed to execute network request: {}", e))?;

  if !output.status.success() {
    let stderr = String::from_utf8_lossy(&output.stderr);
    return Err(format!("Calendar server returned an error: {}", stderr.trim()));
  }

  String::from_utf8(output.stdout)
    .map_err(|e| format!("Calendar response was not valid UTF-8 text: {}", e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_notification::init())
    .invoke_handler(tauri::generate_handler![fetch_webcal_ics])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      #[cfg(target_os = "macos")]
      {
        let menu = tauri::menu::Menu::default(app.handle())?;
        app.set_menu(menu)?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
