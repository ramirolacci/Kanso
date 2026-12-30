pub mod cleaner;
pub mod dedup;
pub mod drives;
pub mod scanner;

use sysinfo::System;

use crate::models::SystemHealth;

pub fn collect_system_health() -> SystemHealth {
    let os_name = System::long_os_version()
        .or_else(System::name)
        .unwrap_or_else(|| std::env::consts::OS.to_string());

    let cpu_cores = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(1);

    SystemHealth {
        app_name: "Kanso".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        os_name,
        cpu_cores,
        rust_ready: true,
    }
}
