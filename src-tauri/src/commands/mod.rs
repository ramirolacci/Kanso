use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::Ordering;
use std::sync::Arc;

use tauri::ipc::Channel;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::core::cleaner::{dir_total_size, scan_safe_cleanup, CleanCancelFlag};
use crate::core::collect_system_health;
use crate::core::dedup::{find_duplicates, DedupCancelFlag};
use crate::core::drives::{list_mounted_drives, list_quick_folders};
use crate::core::scanner::{scan_directory, ScanCancelFlag};
use crate::error::{AppError, AppResult};
use crate::models::{
    CleanProgress, CleanScanResult, DedupProgress, DedupResult, DriveInfo, QuickFolder,
    ScanProgress, ScanResult, SystemHealth, TrashBatchResult,
};

#[tauri::command]
pub fn health_check() -> AppResult<SystemHealth> {
    Ok(collect_system_health())
}

#[tauri::command]
pub fn open_main_window(section: Option<String>, app: AppHandle) -> AppResult<()> {
    if let Some(popover) = app.get_webview_window("tray-popover") {
        let _ = popover.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
    if let Some(sec) = section {
        let _ = app.emit("kanso:navigate", sec);
    }
    Ok(())
}

#[derive(serde::Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct CleanerHandoff {
    drive: String,
    result: CleanScanResult,
}

#[tauri::command]
pub fn open_cleaner_with_result(
    drive: String,
    result: CleanScanResult,
    app: AppHandle,
) -> AppResult<()> {
    if let Some(popover) = app.get_webview_window("tray-popover") {
        let _ = popover.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
    let _ = app.emit("kanso:cleaner-result", CleanerHandoff { drive, result });
    Ok(())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) -> AppResult<()> {
    app.exit(0);
    Ok(())
}

#[tauri::command]
pub fn list_drives() -> AppResult<Vec<DriveInfo>> {
    Ok(list_mounted_drives())
}

#[tauri::command]
pub fn list_user_folders() -> AppResult<Vec<QuickFolder>> {
    Ok(list_quick_folders())
}

#[tauri::command]
pub async fn start_scan(
    path: String,
    on_progress: Channel<ScanProgress>,
    cancel_flag: State<'_, ScanCancelFlag>,
) -> AppResult<ScanResult> {
    let flag = Arc::clone(&cancel_flag.0);
    flag.store(false, Ordering::SeqCst);

    let root_path = PathBuf::from(path);

    tauri::async_runtime::spawn_blocking(move || {
        scan_directory(&root_path, flag, |progress| {
            let _ = on_progress.send(progress);
        })
    })
    .await
    .map_err(|e| AppError::InvalidPath(format!("Error interno del escáner: {e}")))?
}

#[tauri::command]
pub fn cancel_scan(cancel_flag: State<'_, ScanCancelFlag>) -> AppResult<()> {
    cancel_flag.0.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub async fn start_dedup(
    path: String,
    min_size_bytes: u64,
    on_progress: Channel<DedupProgress>,
    cancel_flag: State<'_, DedupCancelFlag>,
) -> AppResult<DedupResult> {
    let flag = Arc::clone(&cancel_flag.0);
    flag.store(false, Ordering::SeqCst);

    let root_path = PathBuf::from(path);

    tauri::async_runtime::spawn_blocking(move || {
        find_duplicates(&root_path, min_size_bytes, flag, |progress| {
            let _ = on_progress.send(progress);
        })
    })
    .await
    .map_err(|e| AppError::InvalidPath(format!("Error interno de deduplicación: {e}")))?
}

#[tauri::command]
pub fn cancel_dedup(cancel_flag: State<'_, DedupCancelFlag>) -> AppResult<()> {
    cancel_flag.0.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub async fn scan_cleaner(
    path: String,
    min_age_days: u64,
    on_progress: Channel<CleanProgress>,
    cancel_flag: State<'_, CleanCancelFlag>,
) -> AppResult<CleanScanResult> {
    let flag = Arc::clone(&cancel_flag.0);
    flag.store(false, Ordering::SeqCst);

    let root_path = PathBuf::from(path);
    tauri::async_runtime::spawn_blocking(move || {
        scan_safe_cleanup(&root_path, min_age_days, flag, |progress| {
            let _ = on_progress.send(progress);
        })
    })
    .await
    .map_err(|e| AppError::InvalidPath(format!("Error interno de limpieza: {e}")))?
}

#[tauri::command]
pub fn cancel_cleaner(cancel_flag: State<'_, CleanCancelFlag>) -> AppResult<()> {
    cancel_flag.0.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub fn reveal_in_explorer(path: String) -> AppResult<()> {
    let target = PathBuf::from(&path);
    if !target.exists() {
        return Err(AppError::InvalidPath(format!(
            "No se encontró la ruta: {path}"
        )));
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .args(["/select,", &path])
            .spawn()?;
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = target;
    }

    Ok(())
}

#[tauri::command]
pub fn move_to_trash(path: String) -> AppResult<()> {
    let target = PathBuf::from(&path);
    if !target.exists() {
        return Err(AppError::InvalidPath(format!(
            "No se encontró el elemento: {path}"
        )));
    }

    trash::delete(&target).map_err(|e| {
        AppError::InvalidPath(format!(
            "No se pudo mover a la Papelera ({}): {e}",
            target.display()
        ))
    })?;

    Ok(())
}

#[tauri::command]
pub async fn trash_files(paths: Vec<String>) -> AppResult<TrashBatchResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut trashed_paths = Vec::new();
        let mut freed_bytes: u64 = 0;
        let mut failed = Vec::new();

        for path_str in paths {
            let path = PathBuf::from(&path_str);
            let size = if path.is_dir() {
                dir_total_size(&path)
            } else {
                std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0)
            };

            match trash::delete(&path) {
                Ok(()) => {
                    trashed_paths.push(path_str);
                    freed_bytes = freed_bytes.saturating_add(size);
                }
                Err(e) => {
                    failed.push(format!("{path_str}: {e}"));
                }
            }
        }

        Ok(TrashBatchResult {
            trashed_paths,
            freed_bytes,
            failed,
        })
    })
    .await
    .map_err(|e| AppError::InvalidPath(format!("Error al mover archivos: {e}")))?
}
