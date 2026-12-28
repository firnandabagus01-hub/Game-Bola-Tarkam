import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { ROADMAP_PHASES } from '../data/godotArchitecture';

interface RoadmapViewProps {
  onNavigateTab: (tab: 'arena' | 'faseA' | 'faseB') => void;
}

export function RoadmapView({ onNavigateTab }: RoadmapViewProps) {
  return (
    <div className="max-w-[1160px] mx-auto px-6 py-8 space-y-10">
      <header className="space-y-2 border-b border-[#2D2925] pb-6 max-w-2xl">
        <p className="text-xs text-[#A89F94]">
          Bola Tarkam 3D Arcade · Peta Jalan Pengembangan A sampai Z
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F3EFE8] [text-wrap:balance]">
          Roadmap Teknis Fase A–F
        </h1>
        <p className="text-sm text-[#BDB5AB] leading-relaxed">
          Fase A &amp; B sudah tuntas dan selaras penuh antara arsitektur scene, bitmask fisika, dan kode GDScript 4. Lanjutkan ke Fase C untuk TouchHUD Android atau uji langsung mekanik intinya di tab Arena 3D.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {ROADMAP_PHASES.map((phase) => {
          const done = phase.status === 'siap';
          return (
            <article
              key={phase.code}
              className={`rounded-lg border p-6 flex flex-col justify-between gap-5 ${
                done
                  ? 'border-[#3C332B] bg-[#191614]'
                  : 'border-[#25211D] bg-[#151311]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F2C14E]">
                    {phase.code}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs ${
                      done ? 'text-[#6EC5A0]' : 'text-[#8F877D]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    <span>{done ? 'Lengkap siap tempel' : 'Tahap berikutnya'}</span>
                  </span>
                </div>

                <h2 className="font-display text-2xl font-bold text-[#F3EFE8]">
                  {phase.title}
                </h2>
                <p className="text-xs text-[#BDB5AB] leading-relaxed">{phase.summary}</p>

                <ul className="pt-2 space-y-1.5 border-t border-[#25211D] text-xs text-[#CFC8BE]">
                  {phase.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="text-[#D95333] mt-0.5" aria-hidden="true">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {done && (
                <button
                  type="button"
                  onClick={() => onNavigateTab(phase.code === 'Fase A' ? 'faseA' : 'faseB')}
                  className="inline-flex items-center justify-between gap-2 pt-3 border-t border-[#2D2925] text-xs font-semibold text-[#E86E50] hover:text-[#F28C72] transition-colors cursor-pointer"
                >
                  <span>Buka {phase.code}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
