use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, UNIX_EPOCH};

use jwalk::WalkDir;
use rayon::prelude::*;

use crate::error::{AppError, AppResult};
use crate::models::{DedupProgress, DedupResult, DuplicateFile, DuplicateGroup};

const PARTIAL_CHUNK_SIZE: usize = 4096;
const FULL_BUFFER_SIZE: usize = 65_536;
const PROGRESS_INTERVAL_MS: u64 = 75;

const PROTECTED_ROOT_DIRS: &[&str] = &[
    "windows",
    "program files",
    "program files (x86)",
    "programdata",
    "$recycle.bin",
    "system volume information",
    "recovery",
];

#[derive(Default)]
pub struct DedupCancelFlag(pub Arc<AtomicBool>);

#[derive(Debug, Clone)]
struct FileCandidate {
    path: PathBuf,
    size: u64,
    modified_ms: u64,
}

fn is_protected_dir(path: &Path, root: &Path) -> bool {
    if path == root {
        return false;
    }
    if path.parent() == Some(root) {
        if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
            let lower = name.to_ascii_lowercase();
            return PROTECTED_ROOT_DIRS.contains(&lower.as_str());
        }
    }
    false
}

fn partial_hash_file(path: &Path, size: u64) -> std::io::Result<blake3::Hash> {
    let mut file = File::open(path)?;
    let mut hasher = blake3::Hasher::new();

    if size <= (PARTIAL_CHUNK_SIZE * 2) as u64 {
        let mut buf = Vec::with_capacity(size as usize);
        file.read_to_end(&mut buf)?;
        hasher.update(&buf);
    } else {
        let mut head = [0u8; PARTIAL_CHUNK_SIZE];
        file.read_exact(&mut head)?;
        hasher.update(&head);

        file.seek(SeekFrom::End(-(PARTIAL_CHUNK_SIZE as i64)))?;
        let mut tail = [0u8; PARTIAL_CHUNK_SIZE];
        file.read_exact(&mut tail)?;
        hasher.update(&tail);
    }

    Ok(hasher.finalize())
}

fn full_hash_file(path: &Path, cancel: &AtomicBool) -> AppResult<blake3::Hash> {
    let mut file = File::open(path)?;
    let mut hasher = blake3::Hasher::new();
    let mut buf = vec![0u8; FULL_BUFFER_SIZE];

    loop {
        if cancel.load(Ordering::Relaxed) {
            return Err(AppError::Cancelled);
        }
        let read = file.read(&mut buf)?;
        if read == 0 {
            break;
        }
        hasher.update(&buf[..read]);
    }

    Ok(hasher.finalize())
}

pub fn find_duplicates<F>(
    root_path: &Path,
    min_size_bytes: u64,
    cancel: Arc<AtomicBool>,
    on_progress: F,
) -> AppResult<DedupResult>
where
    F: Fn(DedupProgress) + Send + Sync,
{
    if !root_path.exists() {
        return Err(AppError::InvalidPath(format!(
            "La ruta no existe: {}",
            root_path.display()
        )));
    }

    let started = Instant::now();
    let root_buf = root_path.to_path_buf();
    let root_for_filter = root_buf.clone();

    // =========================================================================
    // STAGE 1: Collect files and group by exact size
    // =========================================================================
    let mut size_groups: HashMap<u64, Vec<FileCandidate>> = HashMap::new();
    let mut scanned_files: u64 = 0;
    let mut skipped_entries: u64 = 0;
    let mut last_emit = Instant::now();

    let walker = WalkDir::new(&root_buf)
        .skip_hidden(false)
        .follow_links(false)
        .process_read_dir(move |_depth, _path, _state, children| {
            children.retain(|entry_res| match entry_res {
                Ok(entry) => {
                    if entry.file_type().is_dir() {
                        !is_protected_dir(&entry.path(), &root_for_filter)
                    } else {
                        true
                    }
                }
                Err(_) => true,
            });
        });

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

        let file_type = entry.file_type();
        if !file_type.is_file() || file_type.is_symlink() {
            continue;
        }

        let metadata = match entry.metadata() {
            Ok(m) => m,
            Err(_) => {
                skipped_entries += 1;
                continue;
            }
        };

        let size = metadata.len();
        scanned_files += 1;

        if size < min_size_bytes || size == 0 {
            continue;
        }

        let modified_ms = metadata
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        let path = entry.path();

        if last_emit.elapsed() >= Duration::from_millis(PROGRESS_INTERVAL_MS) {
            last_emit = Instant::now();
            on_progress(DedupProgress {
                stage: "scanning".to_string(),
                stage_label: "Etapa 1/3 · Agrupando por tamaño exacto".to_string(),
                processed: scanned_files,
                total: 0,
                current_path: path.to_string_lossy().to_string(),
                elapsed_ms: started.elapsed().as_millis() as u64,
            });
        }

        size_groups.entry(size).or_default().push(FileCandidate {
            path,
            size,
            modified_ms,
        });
    }

    if cancel.load(Ordering::Relaxed) {
        return Err(AppError::Cancelled);
    }

    let stage1_candidates: Vec<FileCandidate> = size_groups
        .into_values()
        .filter(|bucket| bucket.len() >= 2)
        .flatten()
        .collect();

    // =========================================================================
    // STAGE 2: Partial BLAKE3 hash (4 KB head + 4 KB tail) in parallel
    // =========================================================================
    let stage2_total = stage1_candidates.len() as u64;
    let stage2_done = AtomicU64::new(0);
    let last_emit_mutex = Mutex::new(Instant::now());

    on_progress(DedupProgress {
        stage: "partial_hash".to_string(),
        stage_label: "Etapa 2/3 · Hash parcial rápido (4 KB + 4 KB)".to_string(),
        processed: 0,
        total: stage2_total,
        current_path: String::new(),
        elapsed_ms: started.elapsed().as_millis() as u64,
    });

    let partial_results: Vec<Option<((u64, blake3::Hash), FileCandidate)>> = stage1_candidates
        .into_par_iter()
        .map(|candidate| {
            if cancel.load(Ordering::Relaxed) {
                return None;
            }
            let hash = partial_hash_file(&candidate.path, candidate.size).ok()?;
            let done = stage2_done.fetch_add(1, Ordering::Relaxed) + 1;

            if let Ok(mut guard) = last_emit_mutex.try_lock() {
                if guard.elapsed() >= Duration::from_millis(PROGRESS_INTERVAL_MS) {
                    *guard = Instant::now();
                    on_progress(DedupProgress {
                        stage: "partial_hash".to_string(),
                        stage_label: "Etapa 2/3 · Hash parcial rápido (4 KB + 4 KB)".to_string(),
                        processed: done,
                        total: stage2_total,
                        current_path: candidate.path.to_string_lossy().to_string(),
                        elapsed_ms: started.elapsed().as_millis() as u64,
                    });
                }
            }

            Some(((candidate.size, hash), candidate))
        })
        .collect();

    if cancel.load(Ordering::Relaxed) {
        return Err(AppError::Cancelled);
    }

    let mut partial_groups: HashMap<(u64, blake3::Hash), Vec<FileCandidate>> = HashMap::new();
    for item in partial_results.into_iter().flatten() {
        partial_groups.entry(item.0).or_default().push(item.1);
    }

    let stage2_candidates: Vec<FileCandidate> = partial_groups
        .into_values()
        .filter(|bucket| bucket.len() >= 2)
        .flatten()
        .collect();

    // =========================================================================
    // STAGE 3: Full BLAKE3 hash verification in parallel
    // =========================================================================
    let stage3_total = stage2_candidates.len() as u64;
    let stage3_done = AtomicU64::new(0);

    on_progress(DedupProgress {
        stage: "full_hash".to_string(),
        stage_label: "Etapa 3/3 · Verificación completa BLAKE3".to_string(),
        processed: 0,
        total: stage3_total,
        current_path: String::new(),
        elapsed_ms: started.elapsed().as_millis() as u64,
    });

    let full_results: Vec<Option<(blake3::Hash, FileCandidate)>> = stage2_candidates
        .into_par_iter()
        .map(|candidate| {
            if cancel.load(Ordering::Relaxed) {
                return None;
            }
            let hash = full_hash_file(&candidate.path, &cancel).ok()?;
            let done = stage3_done.fetch_add(1, Ordering::Relaxed) + 1;

            if let Ok(mut guard) = last_emit_mutex.try_lock() {
                if guard.elapsed() >= Duration::from_millis(PROGRESS_INTERVAL_MS) {
                    *guard = Instant::now();
                    on_progress(DedupProgress {
                        stage: "full_hash".to_string(),
                        stage_label: "Etapa 3/3 · Verificación completa BLAKE3".to_string(),
                        processed: done,
                        total: stage3_total,
                        current_path: candidate.path.to_string_lossy().to_string(),
                        elapsed_ms: started.elapsed().as_millis() as u64,
                    });
                }
            }

            Some((hash, candidate))
        })
        .collect();

    if cancel.load(Ordering::Relaxed) {
        return Err(AppError::Cancelled);
    }

    let mut full_groups: HashMap<blake3::Hash, Vec<FileCandidate>> = HashMap::new();
    for item in full_results.into_iter().flatten() {
        full_groups.entry(item.0).or_default().push(item.1);
    }

    let mut groups: Vec<DuplicateGroup> = full_groups
        .into_iter()
        .filter(|(_, bucket)| bucket.len() >= 2)
        .map(|(hash, mut bucket)| {
            bucket.sort_by_key(|c| c.modified_ms);
            let size = bucket[0].size;
            let wasted_bytes = size.saturating_mul((bucket.len() - 1) as u64);

            let files: Vec<DuplicateFile> = bucket
                .into_iter()
                .map(|c| {
                    let name = c
                        .path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("")
                        .to_string();
                    let parent_dir = c
                        .path
                        .parent()
                        .map(|p| p.to_string_lossy().to_string())
                        .unwrap_or_default();

                    DuplicateFile {
                        path: c.path.to_string_lossy().to_string(),
                        name,
                        parent_dir,
                        size: c.size,
                        modified_ms: c.modified_ms,
                    }
                })
                .collect();

            DuplicateGroup {
                hash: hash.to_hex().to_string(),
                size,
                wasted_bytes,
                files,
            }
        })
        .collect();

    groups.sort_by_key(|g| std::cmp::Reverse(g.wasted_bytes));

    let total_groups = groups.len();
    let total_duplicate_files: usize = groups.iter().map(|g| g.files.len() - 1).sum();
    let total_wasted_bytes: u64 = groups.iter().map(|g| g.wasted_bytes).sum();
    let duration_ms = started.elapsed().as_millis() as u64;

    on_progress(DedupProgress {
        stage: "done".to_string(),
        stage_label: "Análisis completado".to_string(),
        processed: stage3_total,
        total: stage3_total,
        current_path: String::new(),
        elapsed_ms: duration_ms,
    });

    Ok(DedupResult {
        groups,
        total_groups,
        total_duplicate_files,
        total_wasted_bytes,
        scanned_files,
        skipped_entries,
        duration_ms,
    })
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::sync::atomic::AtomicBool;
    use std::sync::Arc;
    use std::time::{SystemTime, UNIX_EPOCH};

    use super::find_duplicates;
    use crate::error::AppError;

    fn make_temp_dir(label: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock before epoch")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("kanso_dedup_{label}_{nanos}"));
        fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    #[test]
    fn finds_true_duplicates_and_rejects_same_head_tail_different_middle() {
        let root = make_temp_dir("three_stage");
        let sub = root.join("copy_dir");
        fs::create_dir_all(&sub).unwrap();

        // 16 KB file with identical content in two places
        let mut content_a = vec![b'X'; 16_384];
        content_a[8192] = b'A';
        fs::write(root.join("original.bin"), &content_a).unwrap();
        fs::write(sub.join("duplicate.bin"), &content_a).unwrap();

        // 16 KB file with SAME first 4 KB and SAME last 4 KB, but DIFFERENT middle byte!
        let mut content_b = vec![b'X'; 16_384];
        content_b[8192] = b'B';
        fs::write(root.join("tricky_different.bin"), &content_b).unwrap();

        // Small file below threshold
        fs::write(root.join("tiny1.txt"), b"hi").unwrap();
        fs::write(sub.join("tiny2.txt"), b"hi").unwrap();

        let cancel = Arc::new(AtomicBool::new(false));
        let res = find_duplicates(&root, 1024, cancel, |_| {}).expect("dedup should succeed");

        assert_eq!(res.total_groups, 1);
        assert_eq!(res.total_duplicate_files, 1);
        assert_eq!(res.total_wasted_bytes, 16_384);
        assert_eq!(res.groups[0].files.len(), 2);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn respects_cancel_flag() {
        let root = make_temp_dir("cancel");
        fs::write(root.join("a.bin"), vec![1u8; 2048]).unwrap();
        fs::write(root.join("b.bin"), vec![1u8; 2048]).unwrap();

        let cancel = Arc::new(AtomicBool::new(true));
        let err = find_duplicates(&root, 1024, cancel, |_| {}).unwrap_err();
        assert!(matches!(err, AppError::Cancelled));

        let _ = fs::remove_dir_all(&root);
    }
}
