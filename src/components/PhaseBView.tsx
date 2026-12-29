import { FileCode2, Play } from 'lucide-react';
import { GODOT_SCRIPTS } from '../data/godotScripts';
import { GODOT_PHASE_C_SCRIPTS } from '../data/godotPhaseC';
import { GODOT_PHASE_D_SCRIPTS } from '../data/godotPhaseD';

const ALL_GODOT_SCRIPTS = [...GODOT_SCRIPTS, ...GODOT_PHASE_C_SCRIPTS, ...GODOT_PHASE_D_SCRIPTS];
import { GdCodeViewer } from './GdCodeViewer';

interface PhaseBViewProps {
  selectedScriptId: string;
  onSelectScript: (id: string) => void;
  onOpenArena: () => void;
}

export function PhaseBView({ selectedScriptId, onSelectScript, onOpenArena }: PhaseBViewProps) {
  const activeScript =
    ALL_GODOT_SCRIPTS.find((s) => s.id === selectedScriptId) ?? ALL_GODOT_SCRIPTS[0];

  return (
    <div className="max-w-[1380px] mx-auto px-6 py-6 flex flex-col gap-6 lg:h-[calc(100vh-65px)]">
      {/* Header strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 shrink-0">
        <div className="space-y-1">
          <p className="text-xs text-[#A89F94]">
            Fase B–D · {ALL_GODOT_SCRIPTS.length} berkas GDScript 4.3+ · Gameplay, HUD, animasi, dan audio
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F3EFE8]">
            Core Gameplay, Android HUD, Animation & Audio Scripts
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenArena}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#211E1B] border border-[#35302B] text-[#F3EFE8] hover:border-[#D95333]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Play className="w-3.5 h-3.5 text-[#D95333]" />
          <span>Uji Logika di Arena 3D</span>
        </button>
      </div>

      {/* Split IDE workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Script list */}
        <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-3 min-h-0">
          <div className="rounded-lg border border-[#2D2925] bg-[#161412] overflow-y-auto tarkam-scroll divide-y divide-[#24201C]">
            {ALL_GODOT_SCRIPTS.map((script) => {
              const selected = script.id === activeScript.id;
              return (
                <button
                  key={script.id}
                  type="button"
                  onClick={() => onSelectScript(script.id)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#251E1A] text-[#F3EFE8]'
                      : 'text-[#BDB5AB] hover:bg-[#1D1A17] hover:text-[#F3EFE8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCode2
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-[#E86E50]' : 'text-[#6EC5A0]'
                        }`}
                      />
                      <span className="font-mono text-xs font-semibold truncate">
                        {script.filename}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#7D746B] shrink-0">
                      {script.nodeType}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#8F877D] truncate">{script.role}</p>
                </button>
              );
            })}
          </div>

          {/* Active script metadata summary */}
          <div className="rounded-lg border border-[#2D2925] bg-[#181614] p-4 space-y-2.5 shrink-0">
            <div className="text-[11px] font-mono text-[#8F877D] break-all">
              {activeScript.resPath}
            </div>
            <p className="text-xs text-[#CFC8BE] leading-relaxed">{activeScript.summary}</p>
            <div className="pt-2 border-t border-[#2D2925] text-[11px] text-[#8F877D]">
              <span className="text-[#A89F94] font-medium">Ketergantungan: </span>
              {activeScript.dependencies.join(' · ')}
            </div>
          </div>
        </aside>

        {/* Code viewer */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-[520px] lg:min-h-0">
          <GdCodeViewer filename={activeScript.filename} code={activeScript.code} />
        </div>
      </div>
    </div>
  );
}
