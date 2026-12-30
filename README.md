# Kanso (簡素)

**Analizador visual de disco, detector de duplicados BLAKE3 y limpiador seguro para Windows.**

Construido con **Rust + Tauri v2 + React 19 + TypeScript + Tailwind CSS v4** — 100% offline, ultra liviano y diseñado con una estética dark minimalista.

---

## Características principales

### 1. Analizador Visual de Disco (Squarified Treemap)
- **Escaneo multihilo en Rust (`jwalk`):** recorre discos completos en segundos sin congelar la interfaz, transmitiendo progreso en tiempo real mediante **Tauri Channels** y con cancelación inmediata (`AtomicBool`).
- **Treemap interactivo con zoom y breadcrumbs:** visualizá exactamente qué carpetas y tipos de archivo ocupan tu almacenamiento, hacé clic para profundizar y usá `Alt + ↑` para subir de nivel.
- **Inspector de elementos pesados:** abrir y resaltar en el Explorador de Windows, copiar ruta o enviar a la Papelera de reciclaje con confirmación en 2 pasos.

### 2. Detector de Duplicados en 3 Etapas (BLAKE3 + Rayon)
- **Etapa 1 — Tamaño exacto:** descarta al instante ~90% de archivos únicos.
- **Etapa 2 — Hash parcial (4 KB inicio + 4 KB fin):** elimina falsos positivos sin leer gigabytes innecesarios.
- **Etapa 3 — Verificación completa BLAKE3 en paralelo:** cero falsos positivos, aprovechando todos los núcleos del procesador con `rayon`.
- **Protección de sistema activa:** omite automáticamente carpetas críticas de Windows (`Windows`, `Program Files`, `ProgramData`, `$Recycle.Bin`).
- **Selección inteligente:** *Conservar más antiguo*, *Conservar más reciente* y alerta si marcás todas las copias de un grupo.

### 3. Limpiador Inteligente ("Basura Segura")
- **Cachés de desarrollo verificados por manifest:** detecta `node_modules`, `.next`, `dist` (solo junto a `package.json`), `target` (solo junto a `Cargo.toml`), `.venv` y `__pycache__`.
- **Instaladores olvidados en Descargas:** identifica `.exe`, `.msi`, `.iso`, `.zip`, `.rar` y `.7z` pesados (≥ 5 MB) filtrables por antigüedad (`Todos`, `14+`, `30+`, `90+` días).
- **Carpetas vacías:** detecta directorios residuales sin riesgo.

---

## Seguridad y Privacidad
- **100% local y offline:** Kanso no realiza conexiones externas ni envía telemetría.
- **Papelera primero:** toda eliminación pasa por la Papelera de reciclaje de Windows (`trash`) en lugar de borrado irreversible.
- **Sin promesas falsas:** no modifica el Registro de Windows ni borra archivos críticos del sistema operativo.

---

## Atajos de teclado
- `Ctrl + 1` → Analizador Visual
- `Ctrl + 2` → Detector de Duplicados
- `Ctrl + 3` → Limpieza Inteligente
- `Alt + ↑` → Subir un nivel de carpeta en el Analizador

---

## Arquitectura del proyecto

```text
├── src-tauri/                  # Backend nativo en Rust (Tauri v2)
│   └── src/
│       ├── lib.rs              # Bootstrap de Tauri y registro de comandos
│       ├── error.rs            # Errores tipados serializables (thiserror)
│       ├── models/             # DriveInfo, ScanNode, DuplicateGroup, CleanItem
│       ├── core/
│       │   ├── drives.rs       # Lectura en vivo de discos (sysinfo)
│       │   ├── scanner.rs      # Escaneo paralelo de árbol + cancelación (jwalk)
│       │   ├── dedup.rs        # Deduplicación en 3 etapas (blake3 + rayon)
│       │   └── cleaner.rs      # Detección de basura segura verificada
│       └── commands/           # Comandos IPC, Channels y acciones del sistema
└── src/                        # Frontend React 19 + TypeScript (Strict)
    ├── lib/                    # Wrapper tipado tauri.ts, Squarified Treemap, formatters
    ├── stores/                 # Estado modular en Zustand
    ├── components/             # Titlebar custom frameless y Sidebar
    └── features/               # analyzer/, duplicates/, cleaner/
```

---

## Desarrollo local

### Requisitos
- Windows 10 / 11
- Node.js 20+ y **pnpm**
- Rust (`rustup`) y Visual Studio C++ Build Tools

### Comandos
```powershell
# Instalar dependencias
pnpm install

# Ejecutar en modo desarrollo (hot reload React + Rust)
pnpm tauri dev

# Verificar tipos y compilar frontend
pnpm run build

# Ejecutar tests unitarios y linter de Rust
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings

# Generar instalador de producción (.exe NSIS)
pnpm tauri build
```

---

Desarrollado por **Ramiro Lacci** · *WaveFrame Studio*
