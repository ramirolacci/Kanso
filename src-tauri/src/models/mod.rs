pub mod cleaner;
pub mod dedup;
pub mod drive;
pub mod scan;

pub use cleaner::{CleanCategorySummary, CleanItem, CleanProgress, CleanScanResult};
pub use dedup::{
    DedupProgress, DedupResult, DuplicateFile, DuplicateGroup, TrashBatchResult,
};
pub use drive::{DriveInfo, QuickFolder};
pub use scan::{ScanNode, ScanProgress, ScanResult};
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
