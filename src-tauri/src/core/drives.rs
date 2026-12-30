use std::path::PathBuf;

use sysinfo::{DiskKind, Disks};

use crate::models::{DriveInfo, QuickFolder};

pub fn compute_usage_percent(used_bytes: u64, total_bytes: u64) -> f64 {
    if total_bytes == 0 {
        return 0.0;
    }
    let raw = (used_bytes as f64 / total_bytes as f64) * 100.0;
    (raw * 10.0).round() / 10.0
}

pub fn list_mounted_drives() -> Vec<DriveInfo> {
    let disks = Disks::new_with_refreshed_list();

    let mut drives: Vec<DriveInfo> = disks
        .iter()
        .filter(|disk| disk.total_space() > 0)
        .map(|disk| {
            let total_bytes = disk.total_space();
            let available_bytes = disk.available_space();
            let used_bytes = total_bytes.saturating_sub(available_bytes);

            let raw_name = disk.name().to_string_lossy().trim().to_string();
            let mount_point = disk.mount_point().to_string_lossy().to_string();
            let name = if raw_name.is_empty() {
                "Disco local".to_string()
            } else {
                raw_name
            };

            let file_system = disk.file_system().to_string_lossy().to_string();
            let kind = match disk.kind() {
                DiskKind::SSD => "SSD".to_string(),
                DiskKind::HDD => "HDD".to_string(),
                DiskKind::Unknown(_) => "Drive".to_string(),
            };

            DriveInfo {
                name,
                mount_point,
                file_system: if file_system.is_empty() {
                    "Unknown".to_string()
                } else {
                    file_system
                },
                kind,
                total_bytes,
                available_bytes,
                used_bytes,
                usage_percent: compute_usage_percent(used_bytes, total_bytes),
                is_removable: disk.is_removable(),
            }
        })
        .collect();

    drives.sort_by(|a, b| a.mount_point.cmp(&b.mount_point));
    drives
}

pub fn list_quick_folders() -> Vec<QuickFolder> {
    let Some(profile) = std::env::var_os("USERPROFILE") else {
        return Vec::new();
    };
    let base = PathBuf::from(profile);

    let candidates = [
        ("downloads", "Descargas", "Downloads"),
        ("desktop", "Escritorio", "Desktop"),
        ("documents", "Documentos", "Documents"),
        ("pictures", "Imágenes", "Pictures"),
        ("videos", "Videos", "Videos"),
    ];

    candidates
        .into_iter()
        .filter_map(|(id, label, folder)| {
            let full = base.join(folder);
            if full.is_dir() {
                Some(QuickFolder {
                    id: id.to_string(),
                    label: label.to_string(),
                    path: full.to_string_lossy().to_string(),
                })
            } else {
                None
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::compute_usage_percent;

    #[test]
    fn handles_zero_total_bytes() {
        assert_eq!(compute_usage_percent(0, 0), 0.0);
        assert_eq!(compute_usage_percent(100, 0), 0.0);
    }

    #[test]
    fn rounds_to_one_decimal() {
        assert_eq!(compute_usage_percent(1, 3), 33.3);
        assert_eq!(compute_usage_percent(2, 3), 66.7);
        assert_eq!(compute_usage_percent(500, 1000), 50.0);
    }
}
