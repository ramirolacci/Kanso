use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use jwalk::WalkDir;

use crate::error::{AppError, AppResult};
use crate::models::{ScanNode, ScanProgress, ScanResult};

const MAX_TREE_DEPTH: usize = 6;
const MAX_CHILDREN_PER_DIR: usize = 80;
const PROGRESS_INTERVAL_MS: u64 = 75;

#[derive(Default)]
pub struct ScanCancelFlag(pub Arc<AtomicBool>);

#[derive(Default)]
struct DirEntryData {
    direct_size: u64,
    total_size: u64,
    total_files: u64,
    direct_files: Vec<(String, PathBuf, u64)>,
    subdirs: Vec<PathBuf>,
}

pub fn classify_extension(path: &Path) -> &'static str {
    let ext = match path.extension().and_then(|e| e.to_str()) {
        Some(e) => e.to_ascii_lowercase(),
        None => return "other",
    };

    match ext.as_str() {
        "mp4" | "mkv" | "avi" | "mov" | "webm" | "wmv" | "flv" | "m4v" => "video",
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "svg" | "bmp" | "ico" | "avif" | "heic"
        | "raw" | "psd" => "image",
        "mp3" | "wav" | "flac" | "aac" | "ogg" | "m4a" | "wma" => "audio",
        "zip" | "rar" | "7z" | "tar" | "gz" | "bz2" | "xz" | "iso" | "cab" => "archive",
        "rs" | "ts" | "tsx" | "js" | "jsx" | "py" | "go" | "c" | "cpp" | "h" | "hpp" | "java"
        | "cs" | "json" | "toml" | "yaml" | "yml" | "html" | "css" | "sql" | "md" => "code",
        "pdf" | "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" | "txt" | "csv" | "epub" => {
            "document"
        }
        "exe" | "msi" | "dll" | "sys" | "bat" | "ps1" | "cmd" | "appx" | "msix" => "executable",
        _ => "other",
    }
}

fn display_name(path: &Path) -> String {
    path.file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| path.to_string_lossy().to_string())
}

pub fn scan_directory<F>(
    root_path: &Path,
    cancel: Arc<AtomicBool>,
    mut on_progress: F,
) -> AppResult<ScanResult>
where
    F: FnMut(ScanProgress),
{
    if !root_path.exists() {
        return Err(AppError::InvalidPath(format!(
            "La ruta no existe: {}",
            root_path.display()
        )));
    }

    let started = Instant::now();
    let mut last_emit = Instant::now();
    let root_buf = root_path.to_path_buf();

    let mut dirs: HashMap<PathBuf, DirEntryData> = HashMap::new();
    dirs.insert(root_buf.clone(), DirEntryData::default());

    let mut total_files: u64 = 0;
    let mut total_dirs: u64 = 0;
    let mut total_bytes: u64 = 0;
    let mut skipped_entries: u64 = 0;
    let mut last_seen_path = root_buf.to_string_lossy().to_string();

    let walker = WalkDir::new(&root_buf)
        .skip_hidden(false)
        .follow_links(false);

    for entry_result in walker {
        if cancel.load(Ordering::Relaxed) {
            return Err(AppError::Cancelled);
        }

        let entry = match entry_result {
            Ok(e) => e,
            Err(_) => {
                skipped_entries += 1;
                continue;
            }
        };

        let path = entry.path();
        if path == root_buf {
            continue;
        }

        let file_type = entry.file_type();
        if file_type.is_symlink() {
            continue;
        }

        let parent = match path.parent() {
            Some(p) => p.to_path_buf(),
            None => continue,
        };

        if file_type.is_dir() {
            total_dirs += 1;
            dirs.entry(path.clone()).or_default();
            dirs.entry(parent).or_default().subdirs.push(path.clone());
            last_seen_path = path.to_string_lossy().to_string();
        } else if file_type.is_file() {
            let size = match entry.metadata() {
                Ok(meta) => meta.len(),
                Err(_) => {
                    skipped_entries += 1;
                    continue;
                }
            };

            total_files += 1;
            total_bytes = total_bytes.saturating_add(size);

            let parent_data = dirs.entry(parent).or_default();
            parent_data.direct_size = parent_data.direct_size.saturating_add(size);
            parent_data.total_files += 1;

            if entry.depth() <= MAX_TREE_DEPTH {
                let name = display_name(&path);
                parent_data.direct_files.push((name, path, size));
            }
        }

        if last_emit.elapsed() >= Duration::from_millis(PROGRESS_INTERVAL_MS) {
            last_emit = Instant::now();
            on_progress(ScanProgress {
                scanned_files: total_files,
                scanned_dirs: total_dirs,
                total_bytes,
                current_path: last_seen_path.clone(),
                elapsed_ms: started.elapsed().as_millis() as u64,
            });
        }
    }

    if cancel.load(Ordering::Relaxed) {
        return Err(AppError::Cancelled);
    }

    // Propagate sizes bottom-up by sorting directory paths from deepest to shallowest
    let mut dir_paths: Vec<PathBuf> = dirs.keys().cloned().collect();
    dir_paths.sort_by_key(|p| std::cmp::Reverse(p.components().count()));

    for dir_path in &dir_paths {
        let (subtotal_size, subtotal_files) = {
            let data = &dirs[dir_path];
            let mut size = data.direct_size;
            let mut files = data.total_files;
            for sub in &data.subdirs {
                if let Some(sub_data) = dirs.get(sub) {
                    size = size.saturating_add(sub_data.total_size);
                    files = files.saturating_add(sub_data.total_files);
                }
            }
            (size, files)
        };

        if let Some(data) = dirs.get_mut(dir_path) {
            data.total_size = subtotal_size;
            data.total_files = subtotal_files;
        }
    }

    let root = build_node(&root_buf, &dirs, 0);
    let duration_ms = started.elapsed().as_millis() as u64;

    on_progress(ScanProgress {
        scanned_files: total_files,
        scanned_dirs: total_dirs,
        total_bytes,
        current_path: root_buf.to_string_lossy().to_string(),
        elapsed_ms: duration_ms,
    });

    Ok(ScanResult {
        root,
        total_files,
        total_dirs,
        total_bytes,
        skipped_entries,
        duration_ms,
    })
}

fn build_node(path: &Path, dirs: &HashMap<PathBuf, DirEntryData>, depth: usize) -> ScanNode {
    let data = match dirs.get(path) {
        Some(d) => d,
        None => {
            return ScanNode {
                name: display_name(path),
                path: path.to_string_lossy().to_string(),
                size: 0,
                is_dir: true,
                file_count: 0,
                category: "folder".to_string(),
                children: Vec::new(),
            };
        }
    };

    let mut children = Vec::new();

    if depth < MAX_TREE_DEPTH {
        for sub in &data.subdirs {
            let sub_node = build_node(sub, dirs, depth + 1);
            if sub_node.size > 0 || sub_node.file_count > 0 {
                children.push(sub_node);
            }
        }

        for (name, file_path, size) in &data.direct_files {
            children.push(ScanNode {
                name: name.clone(),
                path: file_path.to_string_lossy().to_string(),
                size: *size,
                is_dir: false,
                file_count: 1,
                category: classify_extension(file_path).to_string(),
                children: Vec::new(),
            });
        }

        children.sort_by_key(|a| std::cmp::Reverse(a.size));

        if children.len() > MAX_CHILDREN_PER_DIR {
            let tail = children.split_off(MAX_CHILDREN_PER_DIR - 1);
            let grouped_size: u64 = tail.iter().map(|n| n.size).sum();
            let grouped_files: u64 = tail.iter().map(|n| n.file_count).sum();
            let grouped_count = tail.len();

            children.push(ScanNode {
                name: format!("Otros ({grouped_count} elementos)"),
                path: path.to_string_lossy().to_string(),
                size: grouped_size,
                is_dir: false,
                file_count: grouped_files,
                category: "grouped".to_string(),
                children: Vec::new(),
            });
        }
    }

    ScanNode {
        name: display_name(path),
        path: path.to_string_lossy().to_string(),
        size: data.total_size,
        is_dir: true,
        file_count: data.total_files,
        category: "folder".to_string(),
        children,
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::sync::atomic::AtomicBool;
    use std::sync::Arc;
    use std::time::{SystemTime, UNIX_EPOCH};

    use super::{classify_extension, scan_directory};
    use crate::error::AppError;

    fn make_temp_dir(label: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock before epoch")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("kanso_test_{label}_{nanos}"));
        fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    #[test]
    fn classifies_common_extensions() {
        assert_eq!(classify_extension(std::path::Path::new("movie.MP4")), "video");
        assert_eq!(classify_extension(std::path::Path::new("photo.webp")), "image");
        assert_eq!(classify_extension(std::path::Path::new("backup.zip")), "archive");
        assert_eq!(classify_extension(std::path::Path::new("main.rs")), "code");
        assert_eq!(classify_extension(std::path::Path::new("noext")), "other");
    }

    #[test]
    fn scans_nested_directories_and_sorts_by_size() {
        let root = make_temp_dir("nested");
        let sub_a = root.join("videos");
        let sub_b = root.join("docs");
        fs::create_dir_all(&sub_a).unwrap();
        fs::create_dir_all(&sub_b).unwrap();

        fs::write(sub_a.join("clip.mp4"), vec![0u8; 4096]).unwrap();
        fs::write(sub_b.join("notes.txt"), vec![0u8; 512]).unwrap();
        fs::write(root.join("root.bin"), vec![0u8; 1024]).unwrap();

        let cancel = Arc::new(AtomicBool::new(false));
        let result = scan_directory(&root, cancel, |_| {}).expect("scan should succeed");

        assert_eq!(result.total_files, 3);
        assert_eq!(result.total_dirs, 2);
        assert_eq!(result.total_bytes, 4096 + 512 + 1024);
        assert_eq!(result.root.size, 5632);
        assert_eq!(result.root.children[0].name, "videos");
        assert_eq!(result.root.children[0].size, 4096);
        assert_eq!(result.root.children[1].name, "root.bin");

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn respects_cancellation_flag() {
        let root = make_temp_dir("cancel");
        fs::write(root.join("a.txt"), b"hello").unwrap();

        let cancel = Arc::new(AtomicBool::new(true));
        let err = scan_directory(&root, cancel, |_| {}).unwrap_err();
        assert!(matches!(err, AppError::Cancelled));

        let _ = fs::remove_dir_all(&root);
    }
}
