use crate::core::collect_system_health;
use crate::error::AppResult;
use crate::models::SystemHealth;

#[tauri::command]
pub fn health_check() -> AppResult<SystemHealth> {
    Ok(collect_system_health())
}
