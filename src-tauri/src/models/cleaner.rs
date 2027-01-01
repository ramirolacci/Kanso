use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanItem {
    pub id: String,
    pub category: String,
    pub name: String,
    pub path: String,
    pub parent_label: String,
    pub size: u64,
    pub age_days: u64,
    pub is_dir: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanCategorySummary {
    pub id: String,
    pub title: String,
    pub description: String,
    pub total_bytes: u64,
    pub item_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanProgress {
    pub scanned_dirs: u64,
    pub found_items: usize,
    pub found_bytes: u64,
    pub current_path: String,
    pub elapsed_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanScanResult {
    pub categories: Vec<CleanCategorySummary>,
    pub items: Vec<CleanItem>,
    pub total_reclaimable_bytes: u64,
    pub duration_ms: u64,
}
