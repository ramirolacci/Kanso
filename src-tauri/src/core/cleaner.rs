use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime};

use jwalk::WalkDir;

use crate::error::{AppError, AppResult};
use crate::models::{CleanCategorySummary, CleanItem, CleanProgress, CleanScanResult};

const MIN_INSTALLER_BYTES: u64 = 5 * 1024 * 1024; // 5 MB
const MAX_EMPTY_DIRS: usize = 200;
const MAX_CLEAN_DEPTH: usize = 8;
const PROGRESS_INTERVAL_MS: u64 = 75;

#[derive(Default)]
pub struct CleanCancelFlag(pub Arc<AtomicBool>);

const SKIP_DIRS: &[&str] = &[
    "windows",
    "program files",
    "program files (x86)",
    "programdata",
    "$recycle.bin",
    "system volume information",
    "recovery",
    "appdata",
    ".git",
    ".hg",
    ".svn",
    ".cargo",
    ".rustup",
];

const INSTALLER_EXTS: &[&str] = &["exe", "msi", "msix", "appx", "iso", "zip", "rar", "7z"];

fn age_in_days(path: &Path) -> u64 {
    let modified = fs::metadata(path)
        .and_then(|m| m.modified())
        .unwrap_or_else(|_| SystemTime::now());

    SystemTime::now()
        .duration_since(modified)
        .map(|d| d.as_secs() / 86_400)
        .unwrap_or(0)
}

pub fn dir_total_size(path: &Path) -> u64 {
    WalkDir::new(path)
        .skip_hidden(false)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().is_file())
        .filter_map(|e| e.metadata().ok())
        .map(|m| m.len())
        .sum()
}

fn dir_total_size_cancellable(path: &Path, cancel: &AtomicBool) -> AppResult<u64> {
    let mut total: u64 = 0;
    for entry in WalkDir::new(path)
        .skip_hidden(false)
        .follow_links(false)
        .into_iter()
        .flatten()
    {
        if cancel.load(Ordering::Relaxed) {
            return Err(AppError::Cancelled);
        }
        if entry.file_type().is_file() {
            if let Ok(meta) = entry.metadata() {
                total = total.saturating_add(meta.len());
            }
        }
    }
    Ok(total)
}

fn is_dev_cache_dir(path: &Path, name_lower: &str) -> bool {
    let parent = match path.parent() {
        Some(p) => p,
        None => return false,
    };

    match name_lower {
        "node_modules" => parent.join("package.json").exists(),
        "target" => parent.join("Cargo.toml").exists(),
        ".next" | "dist" => parent.join("package.json").exists(),
        "__pycache__" => true,
        ".venv" => {
            parent.join("requirements.txt").exists() || parent.join("pyproject.toml").exists()
        }
        _ => false,
    }
}

fn is_empty_dir(path: &Path) -> bool {
    match fs::read_dir(path) {
        Ok(mut entries) => entries.next().is_none(),
        Err(_) => false,
    }
}

fn scan_downloads_installers(downloads_dir: &Path, min_age_days: u64, items: &mut Vec<CleanItem>) {
    let entries = match fs::read_dir(downloads_dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }

        let ext = match path.extension().and_then(|e| e.to_str()) {
            Some(e) => e.to_ascii_lowercase(),
            None => continue,
        };
        if !INSTALLER_EXTS.contains(&ext.as_str()) {
            continue;
        }

        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let size = meta.len();
        if size < MIN_INSTALLER_BYTES {
            continue;
        }

        let age_days = age_in_days(&path);
        if age_days < min_age_days {
            continue;
        }

        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();

        items.push(CleanItem {
            id: path.to_string_lossy().to_string(),
            category: "old_installers".to_string(),
            name,
            path: path.to_string_lossy().to_string(),
            parent_label: downloads_dir.to_string_lossy().to_string(),
            size,
            age_days,
            is_dir: false,
        });
    }
}

struct WalkContext<'a, F: FnMut(CleanProgress)> {
    min_age_days: u64,
    cancel: &'a AtomicBool,
    started: Instant,
    last_emit: Instant,
    scanned_dirs: u64,
    found_bytes: u64,
    empty_count: usize,
    items: Vec<CleanItem>,
    on_progress: F,
}

impl<'a, F: FnMut(CleanProgress)> WalkContext<'a, F> {
    fn maybe_emit(&mut self, current_path: &Path) {
        if self.last_emit.elapsed() >= Duration::from_millis(PROGRESS_INTERVAL_MS) {
            self.last_emit = Instant::now();
            (self.on_progress)(CleanProgress {
                scanned_dirs: self.scanned_dirs,
                found_items: self.items.len(),
                found_bytes: self.found_bytes,
                current_path: current_path.to_string_lossy().to_string(),
                elapsed_ms: self.started.elapsed().as_millis() as u64,
            });
        }
    }
}

fn walk_for_safe_targets<F: FnMut(CleanProgress)>(
    dir: &Path,
    depth: usize,
    ctx: &mut WalkContext<'_, F>,
) -> AppResult<()> {
    if ctx.cancel.load(Ordering::Relaxed) {
        return Err(AppError::Cancelled);
    }
    if depth > MAX_CLEAN_DEPTH {
        return Ok(());
    }

    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return Ok(()),
    };

    for entry in entries.flatten() {
        if ctx.cancel.load(Ordering::Relaxed) {
            return Err(AppError::Cancelled);
        }

        let file_type = match entry.file_type() {
            Ok(ft) => ft,
            Err(_) => continue,
        };

        if !file_type.is_dir() || file_type.is_symlink() {
            continue;
        }

        let path = entry.path();
        let name = match path.file_name().and_then(|n| n.to_str()) {
            Some(n) => n.to_string(),
            None => continue,
        };
        let name_lower = name.to_ascii_lowercase();

        if SKIP_DIRS.contains(&name_lower.as_str()) {
            continue;
        }

        ctx.scanned_dirs += 1;
        ctx.maybe_emit(&path);

        if is_dev_cache_dir(&path, &name_lower) {
            let age_days = age_in_days(&path);
            if age_days >= ctx.min_age_days {
                let size = dir_total_size_cancellable(&path, ctx.cancel)?;
                if size > 0 {
                    let parent_label = path
                        .parent()
                        .map(|p| p.to_string_lossy().to_string())
                        .unwrap_or_default();
                    ctx.found_bytes = ctx.found_bytes.saturating_add(size);
                    ctx.items.push(CleanItem {
                        id: path.to_string_lossy().to_string(),
                        category: "dev_cache".to_string(),
                        name,
                        path: path.to_string_lossy().to_string(),
                        parent_label,
                        size,
                        age_days,
                        is_dir: true,
                    });
                }
            }
            continue;
        }

        if ctx.empty_count < MAX_EMPTY_DIRS && !name.starts_with('.') && is_empty_dir(&path) {
            let age_days = age_in_days(&path);
            if age_days >= ctx.min_age_days {
                ctx.empty_count += 1;
                let parent_label = path
                    .parent()
                    .map(|p| p.to_string_lossy().to_string())
                    .unwrap_or_default();
                ctx.items.push(CleanItem {
                    id: path.to_string_lossy().to_string(),
                    category: "empty_dirs".to_string(),
                    name,
                    path: path.to_string_lossy().to_string(),
                    parent_label,
                    size: 0,
                    age_days,
                    is_dir: true,
                });
            }
            continue;
        }

        walk_for_safe_targets(&path, depth + 1, ctx)?;
    }

    Ok(())
}

pub fn scan_safe_cleanup<F>(
    root_path: &Path,
    min_age_days: u64,
    cancel: Arc<AtomicBool>,
    on_progress: F,
) -> AppResult<CleanScanResult>
where
    F: FnMut(CleanProgress),
{
    if !root_path.exists() {
        return Err(AppError::InvalidPath(format!(
            "La ruta no existe: {}",
            root_path.display()
        )));
    }

    let started = Instant::now();
    let mut ctx = WalkContext {
        min_age_days,
        cancel: &cancel,
        started,
        last_emit: Instant::now(),
        scanned_dirs: 0,
        found_bytes: 0,
        empty_count: 0,
        items: Vec::new(),
        on_progress,
    };

    walk_for_safe_targets(root_path, 0, &mut ctx)?;

    if cancel.load(Ordering::Relaxed) {
        return Err(AppError::Cancelled);
    }

    let mut items = ctx.items;

    // Also inspect user's Downloads folder if it lives inside the scanned root
    if let Some(profile) = std::env::var_os("USERPROFILE") {
        let downloads = PathBuf::from(profile).join("Downloads");
        if downloads.exists()
            && downloads
                .to_string_lossy()
                .to_ascii_lowercase()
                .starts_with(&root_path.to_string_lossy().to_ascii_lowercase())
        {
            scan_downloads_installers(&downloads, min_age_days, &mut items);
        }
    }

    // Also check direct Downloads/Descargas inside custom scanned folders (useful for tests & secondary drives)
    for folder_name in ["Downloads", "Descargas"] {
        let candidate = root_path.join(folder_name);
        if candidate.is_dir() {
            let already_scanned = items.iter().any(|it| {
                it.category == "old_installers"
                    && it
                        .parent_label
                        .eq_ignore_ascii_case(&candidate.to_string_lossy())
            });
            if !already_scanned {
                scan_downloads_installers(&candidate, min_age_days, &mut items);
            }
        }
    }

    items.sort_by_key(|it| std::cmp::Reverse(it.size));

    let dev_bytes: u64 = items
        .iter()
        .filter(|i| i.category == "dev_cache")
        .map(|i| i.size)
        .sum();
    let dev_count = items.iter().filter(|i| i.category == "dev_cache").count();

    let inst_bytes: u64 = items
        .iter()
        .filter(|i| i.category == "old_installers")
        .map(|i| i.size)
        .sum();
    let inst_count = items
        .iter()
        .filter(|i| i.category == "old_installers")
        .count();

    let empty_dir_count = items.iter().filter(|i| i.category == "empty_dirs").count();

    let categories = vec![
        CleanCategorySummary {
            id: "dev_cache".to_string(),
            title: "Cachés de desarrollo".to_string(),
            description: "node_modules, target de Rust, .next, dist y __pycache__ regenerables."
                .to_string(),
            total_bytes: dev_bytes,
            item_count: dev_count,
        },
        CleanCategorySummary {
            id: "old_installers".to_string(),
            title: "Instaladores olvidados".to_string(),
            description: "Archivos .exe, .msi, .iso y comprimidos pesados (≥ 5 MB) en Descargas."
                .to_string(),
            total_bytes: inst_bytes,
            item_count: inst_count,
        },
        CleanCategorySummary {
            id: "empty_dirs".to_string(),
            title: "Carpetas vacías".to_string(),
            description: "Directorios residuales sin archivos ni subcarpetas.".to_string(),
            total_bytes: 0,
            item_count: empty_dir_count,
        },
    ];

    let total_reclaimable_bytes = dev_bytes.saturating_add(inst_bytes);
    let duration_ms = started.elapsed().as_millis() as u64;

    Ok(CleanScanResult {
        categories,
        items,
        total_reclaimable_bytes,
        duration_ms,
    })
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::sync::atomic::AtomicBool;
    use std::sync::Arc;
    use std::time::{SystemTime, UNIX_EPOCH};

    use super::scan_safe_cleanup;

    fn make_temp_dir(label: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock before epoch")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("kanso_clean_{label}_{nanos}"));
        fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    #[test]
    fn detects_dev_caches_only_with_project_manifest_and_empty_dirs() {
        let root = make_temp_dir("dev_and_empty");

        // Valid JS project with node_modules
        let js_proj = root.join("my-web-app");
        fs::create_dir_all(js_proj.join("node_modules")).unwrap();
        fs::write(js_proj.join("package.json"), b"{}").unwrap();
        fs::write(js_proj.join("node_modules").join("dep.js"), vec![0u8; 4096]).unwrap();

        // Random folder named "target" WITHOUT Cargo.toml -> MUST NOT be flagged as dev_cache
        let random_proj = root.join("random_dir");
        fs::create_dir_all(random_proj.join("target")).unwrap();
        fs::write(random_proj.join("target").join("important.txt"), b"keep").unwrap();

        // Genuine empty dir
        fs::create_dir_all(root.join("leftover_empty")).unwrap();

        let cancel = Arc::new(AtomicBool::new(false));
        let res = scan_safe_cleanup(&root, 0, cancel, |_| {}).expect("clean scan should succeed");

        let dev_items: Vec<_> = res
            .items
            .iter()
            .filter(|i| i.category == "dev_cache")
            .collect();
        assert_eq!(dev_items.len(), 1);
        assert_eq!(dev_items[0].name, "node_modules");
        assert_eq!(dev_items[0].size, 4096);

        let empty_items: Vec<_> = res
            .items
            .iter()
            .filter(|i| i.category == "empty_dirs")
            .collect();
        assert_eq!(empty_items.len(), 1);
        assert_eq!(empty_items[0].name, "leftover_empty");

        let _ = fs::remove_dir_all(&root);
    }
}
