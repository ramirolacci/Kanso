import { Copy, Fingerprint, Layers, ShieldAlert } from "lucide-react";
import { useAppStore } from "../../stores/useAppStore";

const STAGES = [
  {
    step: "01",
    title: "Filtro por tamaño exacto",
    desc: "Descarta al instante ~90% de los archivos sin tocar el contenido.",
  },
  {
    step: "02",
    title: "Hash parcial (4 KB + 4 KB)",
    desc: "Compara cabecera y cola con BLAKE3 para evitar leer gigas innecesarios.",
  },
  {
    step: "03",
    title: "Verificación completa paralela",
    desc: "Confirma duplicados 100% idénticos usando todos los núcleos con Rayon.",
  },
];

export function DuplicatesView() {
  const selectedDrive = useAppStore((s) => s.selectedDrive);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Detector de Duplicados
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-50">
          Eliminá archivos repetidos sin riesgo
        </h1>
      </div>

      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700/80 bg-zinc-950">
              <Copy className="h-5 w-5 text-zinc-200" />
            </div>
            <div>
              <h2 className="text-base font-medium text-zinc-100">
                Motor BLAKE3 en 3 etapas
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Unidad objetivo actual:{" "}
                <span className="font-mono text-zinc-200">
                  {selectedDrive ?? "Ninguna"}
                </span>
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-400">
            <Layers className="h-3.5 w-3.5" />
            Listo para Fase 3
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          {STAGES.map((stage) => (
            <div
              key={stage.step}
              className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4"
            >
              <span className="font-mono text-[11px] text-zinc-500">
                ETAPA {stage.step}
              </span>
              <p className="mt-1.5 text-sm font-medium text-zinc-100">
                {stage.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                {stage.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
          <Fingerprint className="h-3.5 w-3.5" />
          <span>Cero falsos positivos</span>
          <span className="text-zinc-700">·</span>
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Todo borrado pasa primero por la Papelera de reciclaje</span>
        </div>
      </section>
    </div>
  );
}
