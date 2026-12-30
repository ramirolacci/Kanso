use crate::core::collect_system_health;
use crate::core::drives::list_mounted_drives;
use crate::error::AppResult;
use crate::models::{DriveInfo, SystemHealth};

#[tauri::command]
pub fn health_check() -> AppResult<SystemHealth> {
    Ok(collect_system_health())
}

#[tauri::command]
pub fn list_drives() -> AppResult<Vec<DriveInfo>> {
    Ok(list_mounted_drives())
}
