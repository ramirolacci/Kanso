<div align="center">
  <img src="src-tauri/icons/128x128.png" alt="Kanso Logo" width="76" height="76" />
  <h1>Kanso</h1>
  <p><strong>Analizador visual de disco, detector de duplicados y limpiador seguro para Windows.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/rust-%23000000.svg?style=for-the-badge&logo=rust&logoColor=white" alt="Rust" />
    <img src="https://img.shields.io/badge/tauri-%2324C8DB.svg?style=for-the-badge&logo=tauri&logoColor=%23FFFFFF" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Windows-10%20%2F%2011-17251E?style=flat-square&logo=windows&logoColor=white" alt="Windows 10/11" />
    <img src="https://img.shields.io/badge/Instalador-~1.5%20MB-F7BF31?style=flat-square&labelColor=121814" alt="Installer Size" />
  </p>
</div>

---

## Descripción

**Kanso** (*簡素*, simplicidad y eliminación de lo innecesario) es una aplicación de escritorio nativa para Windows construida con **Rust + Tauri v2 + React + TypeScript**. Permite visualizar qué ocupa espacio en tus discos con un gráfico de dona interactivo, detectar archivos 100% idénticos por contenido real y limpiar cachés regenerables, instaladores olvidados y carpetas vacías de forma segura.

> **Enfoque seguro y honesto:** Kanso funciona **100% offline**, no modifica el Registro de Windows ni toca archivos críticos del sistema operativo. Toda eliminación pasa primero por la **Papelera de reciclaje de Windows** para que puedas restaurar cualquier archivo si lo necesitás.

---

## Galería

| Analizador — Panorama y accesos rápidos | Analizador — Gráfico de Dona e Inspector |
| :---: | :---: |
| ![Analizador Inicio](docs/Screenshots/Screenshot_1.png) | ![Analizador Dona](docs/Screenshots/Screenshot_2.png) |

| Duplicados — Accesos rápidos por carpeta | Duplicados — Resultados y selección inteligente |
| :---: | :---: |
| ![Duplicados Inicio](docs/Screenshots/Screenshot_3.png) | ![Duplicados Resultados](docs/Screenshots/Screenshot_4.png) |

| Limpieza — Categorías seguras | Limpieza — Cachés e instaladores detectados |
| :---: | :---: |
| ![Limpieza Inicio](docs/Screenshots/Screenshot_5.png) | ![Limpieza Resultados](docs/Screenshots/Screenshot_6.png) |

---

## Características principales

### 1. Analizador Visual de Disco
- **Escaneo multihilo en Rust (`jwalk`):** recorre unidades completas o carpetas puntuales (`Descargas`, `Escritorio`, `Documentos`, `Imágenes`, `Videos`) con progreso en tiempo real vía **Tauri Channels** y cancelación instantánea.
- **Gráfico de Dona interactivo:** navegación por clic en carpetas, hover sincronizado con la tabla de elementos, breadcrumbs inteligentes con colapso dinámico y retorno rápido (`Alt + ↑`).
- **Acciones directas:** mostrar y seleccionar el elemento en el Explorador de Windows, copiar ruta o enviar a la Papelera con confirmación en modal.

### 2. Detector de Duplicados en 3 Etapas
- **Motor BLAKE3 + Rayon:** filtra por tamaño exacto → muestreo parcial (4 KB iniciales + 4 KB finales) → verificación criptográfica completa en paralelo para garantizar cero falsos positivos.
- **Protección de sistema:** omite automáticamente `Windows`, `Program Files`, `ProgramData` y `$Recycle.Bin`.
- **Selección inteligente:** botones rápidos *Conservar más antiguo* / *Conservar más reciente* y aviso automático si marcás todas las copias de un grupo.

### 3. Limpieza Segura
- **Cachés de desarrollo verificados:** detecta `node_modules`, `.next`, `dist` (junto a `package.json`), `target` (junto a `Cargo.toml`), `.venv` y `__pycache__`.
- **Instaladores olvidados:** identifica `.exe`, `.msi`, `.iso`, `.zip`, `.rar` y `.7z` pesados (≥ 5 MB) filtrables por antigüedad (`Todos`, `14+`, `30+`, `90+` días).
- **Carpetas vacías:** localiza directorios residuales sin contenido.
- **Progreso en vivo y cancelación inmediata:** muestra cada ruta analizada en tiempo real y responde al instante al cancelar.

### 4. Experiencia nativa en Windows
- **Bandeja del sistema (*System Tray*) + Mini Panel flotante:** cerrar con `X` minimiza Kanso a la bandeja; 1 clic despliega un panel compacto con el estado en vivo de tus unidades y accesos rápidos; doble clic abre la ventana principal.
- **Ultraliviana:** instalador NSIS de **~1.5 MB** usando WebView2 nativo de Windows y fuentes empaquetadas localmente (*Plus Jakarta Sans* + *JetBrains Mono*).

---

## Atajos de teclado

| Atajo | Acción |
| :--- | :--- |
| `Ctrl + 1` | Ir a **Analizador** |
| `Ctrl + 2` | Ir a **Duplicados** |
| `Ctrl + 3` | Ir a **Limpieza** |
| `Alt + ↑` | Subir un nivel de carpeta en el Analizador |
| `Esc` | Cerrar modal de confirmación |

---

## Arquitectura del proyecto

```text
Kanso/
├── docs/
│   └── Screenshots/            # Capturas para el README (fuera del bundle .exe)
├── src-tauri/                  # Backend nativo en Rust (Tauri v2)
│   └── src/
│       ├── lib.rs              # Bootstrap de Tauri, System Tray y comandos IPC
│       ├── error.rs            # Errores tipados serializables (thiserror)
│       ├── models/             # DriveInfo, ScanNode, DuplicateGroup, CleanItem
│       ├── core/
│       │   ├── drives.rs       # Lectura en vivo de unidades y carpetas de usuario (sysinfo)
│       │   ├── scanner.rs      # Escaneo paralelo + árbol agregado + cancelación (jwalk)
│       │   ├── dedup.rs        # Deduplicación en 3 etapas (blake3 + rayon)
│       │   └── cleaner.rs      # Detector de cachés, instaladores y carpetas vacías
│       └── commands/           # Comandos Tauri, Channels de progreso y Papelera (trash)
└── src/                        # Frontend React 19 + TypeScript (Strict)
    ├── lib/                    # Wrapper tipado tauri.ts y formateadores
    ├── stores/                 # Estado modular por unidad en Zustand
    ├── components/             # Titlebar, Sidebar, TrayPopover, LoadingStage, ConfirmTrashModal
    └── features/               # analyzer/ (DonutChart + Inspector), duplicates/, cleaner/
```

---

## Instalación y desarrollo local

### Requisitos
- **Windows 10 / 11**
- **Node.js 20+** y **pnpm**
- **Rust (`rustup`)** y **Visual Studio C++ Build Tools**

### Comandos
```powershell
# 1. Instalar dependencias
pnpm install

# 2. Ejecutar en modo desarrollo (hot reload React + Rust)
pnpm tauri dev

# 3. Verificar tipos y compilar frontend
pnpm run build

# 4. Ejecutar tests unitarios y linter de Rust
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings

# 5. Generar instalador de producción (.exe NSIS)
pnpm tauri build
```

---

## Privacidad y seguridad
- **100% offline:** no realiza peticiones externas, no recopila métricas ni telemetría.
- **Papelera primero:** todos los archivos eliminados se mueven a la Papelera de reciclaje de Windows.
- **Estado fresco por sesión:** al salir por completo y volver a abrir la app, los análisis arrancan limpios para reflejar siempre el estado real del disco.

---

<div align="center">
  Desarrollado por <strong>Ramiro Lacci</strong> · <em>WaveFrame Studio</em>
</div>
