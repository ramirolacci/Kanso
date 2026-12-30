use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::Ordering;
use std::sync::Arc;

use tauri::ipc::Channel;
use tauri::State;

use crate::core::collect_system_health;
use crate::core::drives::list_mounted_drives;
use crate::core::scanner::{scan_directory, ScanCancelFlag};
use crate::error::{AppError, AppResult};
use crate::models::{DriveInfo, ScanProgress, ScanResult, SystemHealth};

#[tauri::command]
pub fn health_check() -> AppResult<SystemHealth> {
    Ok(collect_system_health())
}

#[tauri::command]
pub fn list_drives() -> AppResult<Vec<DriveInfo>> {
    Ok(list_mounted_drives())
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
