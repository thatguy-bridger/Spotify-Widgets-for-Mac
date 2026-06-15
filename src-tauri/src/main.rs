#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;

#[tauri::command]
fn get_spotify() -> String {
    let script = r#"
if application "Spotify" is running then
  tell application "Spotify"
    try
      set currentState to player state as string
      if currentState is "playing" or currentState is "paused" then
        set trackName to name of current track
        set artworkUrl to artwork url of current track
        set trackDuration to duration of current track
        set playerPos to player position
        return "OK||" & trackName & "||" & artworkUrl & "||" & currentState & "||" & trackDuration & "||" & playerPos
      else
        return "NOT_PLAYING"
      end if
    on error
      return "NOT_PLAYING"
    end try
  end tell
else
  return "SPOTIFY_CLOSED"
end if
"#;

    let output = Command::new("osascript")
        .arg("-e")
        .arg(script)
        .output();

    match output {
        Ok(o) => String::from_utf8_lossy(&o.stdout).trim().to_string(),
        Err(_) => "SPOTIFY_CLOSED".to_string(),
    }
}

#[tauri::command]
fn spotify_playpause() {
    Command::new("osascript")
        .arg("-e")
        .arg(r#"tell application "Spotify" to playpause"#)
        .output()
        .ok();
}

#[tauri::command]
fn open_spotify() {
    Command::new("open")
        .arg("-a")
        .arg("Spotify")
        .output()
        .ok();
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_spotify,
            spotify_playpause,
            open_spotify,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}