pub mod drive;

pub use drive::DriveInfo;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemHealth {
    pub app_name: String,
    pub version: String,
    pub os_name: String,
    pub cpu_cores: usize,
    pub rust_ready: bool,
}
