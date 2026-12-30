import { FolderX, Layers, PackageOpen, Sparkles, Trash2 } from "lucide-react";

const CATEGORIES = [
  {
    icon: PackageOpen,
    title: "Cachés de desarrollo inactivos",
    desc: "Detecta carpetas node_modules, target, .next y dist sin actividad reciente.",
  },
  {
    icon: Trash2,
    title: "Instaladores olvidados",
    desc: "Encuentra .exe, .msi y .zip pesados acumulados en tu carpeta de Descargas.",
  },
  {
    icon: FolderX,
    title: "Carpetas vacías",
    desc: "Limpia directorios residuales dejados por programas desinstalados.",
  },
];

export function CleanerView() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Limpieza Inteligente
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-50">
          Basura segura, control total
        </h1>
      </div>

      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700/80 bg-zinc-950">
              <Sparkles className="h-5 w-5 text-zinc-200" />
            </div>
            <div>
              <h2 className="text-base font-medium text-zinc-100">
                Sin tocar archivos críticos de Windows
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Kanso solo sugiere elementos de alto impacto y riesgo cero,
                enviados siempre a la Papelera.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-400">
            <Layers className="h-3.5 w-3.5" />
            Listo para Fase 4
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.title}
                className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4"
              >
                <Icon className="h-4 w-4 text-zinc-300" />
                <p className="mt-3 text-sm font-medium text-zinc-100">
                  {cat.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  {cat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
