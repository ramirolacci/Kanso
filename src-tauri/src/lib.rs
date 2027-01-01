pub mod commands;
pub mod core;
pub mod error;
pub mod models;

use core::cleaner::CleanCancelFlag;
use core::dedup::DedupCancelFlag;
use core::scanner::ScanCancelFlag;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WindowEvent};

fn show_main(app: &AppHandle, section: Option<&str>) {
    if let Some(popover) = app.get_webview_window("tray-popover") {
        let _ = popover.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
    if let Some(sec) = section {
        let _ = app.emit("kanso:navigate", sec.to_string());
    }
}

fn toggle_tray_popover(app: &AppHandle) {
    let Some(popover) = app.get_webview_window("tray-popover") else {
        show_main(app, None);
        return;
    };

    if popover.is_visible().unwrap_or(false) {
        let _ = popover.hide();
        return;
    }

    if let Ok(Some(monitor)) = popover.primary_monitor() {
        let work_area = monitor.work_area();
        let win_size = popover
            .outer_size()
            .unwrap_or(tauri::PhysicalSize { width: 340, height: 496 });
        let margin: i32 = 12;
        let x = work_area.position.x + work_area.size.width as i32 - win_size.width as i32 - margin;
        let y = work_area.position.y + work_area.size.height as i32 - win_size.height as i32 - margin;
        let _ = popover.set_position(PhysicalPosition::new(x, y));
    }

    let _ = popover.show();
    let _ = popover.set_focus();
    let _ = app.emit("kanso:tray-refresh", ());
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ScanCancelFlag::default())
        .manage(DedupCancelFlag::default())
        .manage(CleanCancelFlag::default())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let open_i = MenuItem::with_id(app, "open", "Abrir Kanso", true, None::<&str>)?;
            let analyzer_i =
                MenuItem::with_id(app, "analyzer", "Analizador de disco", true, None::<&str>)?;
            let dup_i =
                MenuItem::with_id(app, "duplicates", "Buscar duplicados", true, None::<&str>)?;
            let clean_i =
                MenuItem::with_id(app, "cleaner", "Limpieza segura", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_i = MenuItem::with_id(app, "quit", "Salir de Kanso", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[&open_i, &analyzer_i, &dup_i, &clean_i, &sep, &quit_i],
            )?;

            let mut tray_builder = TrayIconBuilder::with_id("kanso-tray")
                .tooltip("Kanso — Analizador de Disco")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main(app, None),
                    "analyzer" => show_main(app, Some("analyzer")),
                    "duplicates" => show_main(app, Some("duplicates")),
                    "cleaner" => show_main(app, Some("cleaner")),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| match event {
                    TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } => {
                        toggle_tray_popover(tray.app_handle());
                    }
                    TrayIconEvent::DoubleClick {
                        button: MouseButton::Left,
                        ..
                    } => {
                        show_main(tray.app_handle(), None);
                    }
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } if window.label() == "main" => {
                api.prevent_close();
                let _ = window.hide();
            }
            WindowEvent::Focused(false) if window.label() == "tray-popover" => {
                let _ = window.hide();
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            commands::health_check,
            commands::open_main_window,
            commands::open_cleaner_with_result,
            commands::quit_app,
            commands::list_drives,
            commands::list_user_folders,
            commands::start_scan,
            commands::cancel_scan,
            commands::start_dedup,
            commands::cancel_dedup,
            commands::scan_cleaner,
            commands::cancel_cleaner,
            commands::reveal_in_explorer,
            commands::move_to_trash,
            commands::trash_files,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kanso");
}
