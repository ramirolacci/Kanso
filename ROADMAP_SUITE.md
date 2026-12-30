# Desktop Suite Roadmap & Context (WaveFrame / Ramiro Lacci)

> **Propósito de este archivo:** Mantener continuidad de contexto, estándares de ingeniería y criterio de producto al pasar de un proyecto a otro en nuevos repositorios/chats. Al iniciar un proyecto nuevo, incluí este archivo en la carpeta raíz y pedile al agente que lo lea primero.

---

## 1. Perfil y Forma de Trabajo
- **Desarrollador:** Ramiro Lacci (`github.com/ramirolacci` — WaveFrame Studio).
- **Fortalezas:** React, TypeScript, Tailwind CSS, Vite, animaciones (GSAP / Motion), interfaces dark minimalistas/editoriales de nivel producto.
- **Objetivo técnico actual:** Dominar desarrollo de aplicaciones de escritorio profesionales con **Tauri v2 (Rust + React/TypeScript)** aplicando arquitectura limpia, buenas prácticas y estándares publicables en **Microsoft Store (MSIX)**.
- **Reglas de colaboración con el asistente:**
  - Tener criterio propio: cuestionar malas ideas de producto o arquitectura en lugar de dar siempre la razón.
  - Priorizar arquitectura modular, código limpio y nivel profesional (nunca "código de tutorial").
  - Trabajar de forma ordenada, fase por fase, validando cada hito antes de pasar al siguiente.

---

## 2. Stack Estándar de la Suite
- **Shell de Escritorio:** Tauri v2 (Rust backend + WebView2 nativo en Windows).
- **Frontend:** React 19 + TypeScript (strict) + Vite + Tailwind CSS + Framer Motion / Lucide Icons (**gestor de paquetes: únicamente `pnpm`**).
- **Distribución:** Instaladores livianos (~10 MB) + empaquetado MSIX para Microsoft Store.
- **Estética:** Dark minimalista editorial, micro-interacciones fluidas, cero bloatware, 100% honestidad técnica (sin humo ni promesas falsas de "optimización").

---

## 3. Roadmap de Proyectos (Orden Estratégico)

### Proyecto 1 — **Kanso** *(En curso — Gratis / Portfolio / LinkedIn)*
- **Concepto:** Analizador visual de disco ultra rápido + detector de duplicados reales + limpiador inteligente de cachés seguros.
- **Por qué primero:** Rust puro en su máximo esplendor (`jwalk`, `rayon`, `blake3`, `trash`), sin dependencias de APIs oscuras ni sidecars. Alto impacto visual para LinkedIn y GitHub.
- **Habilidades clave de Rust que consolida:** Paralelismo, manejo de memoria, streaming de progreso por Tauri Channels, manejo seguro de errores (`thiserror`), arquitectura modular.

### Proyecto 2 — **Bóveda Privada Encriptada** *(Prioridad alta — Monetizable en Microsoft Store)*
- **Concepto:** Ocultar y proteger archivos, fotos, videos y GIFs mediante **criptografía real local** (no el atributo "oculto" de Windows ni trucos de renombrado).
- **Arquitectura prevista:**
  - Acceso por PIN/contraseña con derivación de clave **Argon2id**.
  - Encriptación autenticada **AES-256-GCM** o **ChaCha20-Poly1305** dentro de contenedores opacos.
  - Limpieza segura de claves en RAM (`zeroize`).
  - Previsualización de fotos/videos **dentro de la app** sin desencriptar permanentemente al disco.
  - Clave de recuperación exportable/imprimible para evitar pérdida irreversible de datos.
- **Por qué gana:** Windows no tiene una "Carpeta Privada" moderna y simple de fábrica; alternativas como VeraCrypt son demasiado técnicas para el usuario común.

### Proyecto 3 — **Caja de Herramientas Offline para Archivos** *(Monetizable en Microsoft Store)*
- **Concepto:** Alternativa 100% offline, rápida y privada a webs llenas de anuncios (tipo iLovePDF / convertidores online).
- **Módulos:** Compresión/conversión de imágenes en lote (WebP/AVIF/PNG/JPG), unir/dividir/comprimir PDFs, recorte de video y video-a-GIF (integrando `ffmpeg` como sidecar), renombrado masivo inteligente, OCR rápido.

### Proyecto 4 (Descartado como proyecto nuevo — ya resuelto en `WiFi-Impostor`)
- **Nota:** Ramiro ya construyó **WiFi Impostor** (Python/FastAPI + React/TS + SQLite + PyWebView) cubriendo telemetría Wi-Fi, latencia/jitter en tiempo real, radar ARP/OUI e inventario de dispositivos. No tiene sentido rehacerlo desde cero; solo valdría la pena portarlo a Tauri v2 en el futuro si se quisiera publicar en la Microsoft Store con binario liviano.

### Idea en Backlog Avanzado — **Archivador en Frío (BYOS / Cloud Files API)**
- **Concepto:** Subir archivos pesados a almacenamiento propio del usuario (Cloudflare R2 / Backblaze B2 / S3) dejando placeholders de 0 bytes en disco mediante `CfApi` de Windows. Solo para datos (nunca programas instalados).
