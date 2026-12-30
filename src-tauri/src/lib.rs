pub mod commands;
pub mod core;
pub mod error;
pub mod models;

use core::scanner::ScanCancelFlag;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ScanCancelFlag::default())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::health_check,
            commands::list_drives,
            commands::start_scan,
            commands::cancel_scan,
            commands::reveal_in_explorer,
            commands::move_to_trash,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kanso");
}
