import { CheckCircle2, Play, Shield, Sword, Wrench } from 'lucide-react';
import {
  DRAFT_CONTROLS,
  DRAFT_MILESTONES,
  DRAFT_QA_CHECKLIST,
  DRAFT_RULES,
  DRAFT_STATES,
} from '../data/gameDraft';

interface WorkDraftViewProps {
  onOpenArena: () => void;
}

export function WorkDraftView({ onOpenArena }: WorkDraftViewProps) {
  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#2D2925] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs text-[#A89F94]">
            Draft Kerja Terstruktur · Bola Tarkam 3D Kebun Bambu
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F3EFE8] [text-wrap:balance]">
            Rancangan Penuh Awal hingga Akhir
          </h1>
          <p className="text-sm text-[#BDB5AB] leading-relaxed">
            Dokumen acuan tunggal sebelum &amp; saat game dijalankan: pemetaan lengkap seluruh tombol Serang &amp; Bertahan (termasuk <strong className="text-[#F3EFE8]">Tekan/Pressing</strong>, <strong className="text-[#F3EFE8]">Pres 2</strong>, <strong className="text-[#F3EFE8]">Tekel</strong>, dan <strong className="text-[#F3EFE8]">Terobos</strong>), state machine, aturan lapangan, serta daftar uji QA.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenArena}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-md bg-[#D95333] hover:bg-[#E46344] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          <Play className="w-3.5 h-3.5" />
          <span>Mainkan Arena 3D</span>
        </button>
      </header>

      {/* 01. Tahapan Kerja */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F3EFE8]">01. Tahapan Pengembangan (Dari Draft sampai Rilis)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {DRAFT_MILESTONES.map((m) => (
            <div
              key={m.step}
              className="rounded-lg border border-[#2D2925] bg-[#161412] p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-[#F2C14E]">{m.step}</span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    m.state === 'selesai'
                      ? 'text-[#6EC5A0]'
                      : m.state === 'aktif'
                        ? 'text-[#E86E50]'
                        : 'text-[#8F877D]'
                  }`}
                >
                  {m.state === 'selesai' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Wrench className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {m.state === 'selesai'
                      ? 'Aktif di Arena'
                      : m.state === 'aktif'
                        ? 'Disempurnakan'
                        : 'Tahap Berikutnya'}
                  </span>
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#F3EFE8] leading-tight">
                {m.title}
              </h3>
              <p className="text-xs text-[#A89F94] leading-relaxed">{m.goal}</p>
              <ul className="pt-2 border-t border-[#25211D] space-y-1.5 text-xs text-[#CFC8BE]">
                {m.items.map((it) => (
                  <li key={it} className="flex items-start gap-2">
                    <span className="text-[#D95333] mt-0.5" aria-hidden="true">·</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 02. Spesifikasi Lengkap Tombol Serang & Bertahan */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">
            02. Matriks Fungsi Semua Tombol (Mode Serang &amp; Bertahan)
          </h2>
          <div className="flex items-center gap-4 text-xs text-[#A89F94]">
            <span className="inline-flex items-center gap-1.5">
              <Sword className="w-3.5 h-3.5 text-[#E86E50]" /> Serang (Pegang Bola)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#6EC5A0]" /> Bertahan (Tanpa Bola)
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#2D2925] bg-[#161412] overflow-x-auto tarkam-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2D2925] bg-[#1A1715] text-xs font-medium text-[#A69E94]">
                <th className="py-2.5 px-4">Mode</th>
                <th className="py-2.5 px-3">Tombol</th>
                <th className="py-2.5 px-3">Keyboard</th>
                <th className="py-2.5 px-3">Input</th>
                <th className="py-2.5 px-3">Perilaku Nyata</th>
                <th className="py-2.5 px-4">Pengaman Bug</th>
              </tr>
            </thead>
            <tbody>
              {DRAFT_CONTROLS.map((row) => (
                <tr key={`${row.mode}-${row.buttonLabel}`} className="border-b border-[#24201C] text-xs">
                  <td
                    className={`py-2.5 px-4 font-medium whitespace-nowrap ${
                      row.mode === 'Serang'
                        ? 'text-[#E86E50]'
                        : row.mode === 'Bertahan'
                          ? 'text-[#6EC5A0]'
                          : 'text-[#F2C14E]'
                    }`}
                  >
                    {row.mode}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#F3EFE8] whitespace-nowrap">
                    {row.buttonLabel}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#BDB5AB] whitespace-nowrap">
                    {row.keyBind}
                  </td>
                  <td className="py-2.5 px-3 text-[#A89F94] whitespace-nowrap">{row.inputType}</td>
                  <td className="py-2.5 px-3 text-[#CFC8BE] min-w-[260px]">{row.exactBehavior}</td>
                  <td className="py-2.5 px-4 text-[#9E958B] min-w-[220px]">{row.edgeCaseGuard}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 03. State Machine & Aturan Lapangan */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">03. Alur State Machine Pertandingan</h2>
          <div className="divide-y divide-[#25211D] border-y border-[#2D2925]">
            {DRAFT_STATES.map((s) => (
              <div key={s.phase} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F2C14E]">{s.phase}</span>
                  <span className="text-[11px] text-[#8F877D]">{s.entryTrigger}</span>
                </div>
                <p className="text-xs text-[#CFC8BE]">{s.activeSystems}</p>
                <p className="text-[11px] text-[#6EC5A0]">Transisi: {s.exitTransition}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">04. Aturan Permainan &amp; Anti-Bug</h2>
          <div className="divide-y divide-[#25211D] border-y border-[#2D2925]">
            {DRAFT_RULES.map((r) => (
              <div key={r.rule} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#F3EFE8]">{r.rule}</span>
                  <span className="font-mono text-[11px] text-[#A89F94]">{r.condition}</span>
                </div>
                <p className="text-xs text-[#CFC8BE]">{r.resolution}</p>
                <p className="text-[11px] text-[#9E958B]">Anti-bug: {r.antiBugNote}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 05. Daftar Uji QA */}
      <section className="space-y-4 pb-8">
        <h2 className="text-lg font-semibold text-[#F3EFE8]">05. Checklist Pengujian Wajib (QA)</h2>
        <div className="rounded-lg border border-[#2D2925] bg-[#161412] overflow-x-auto tarkam-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#2D2925] bg-[#1A1715] font-medium text-[#A69E94]">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-3">Area</th>
                <th className="py-2.5 px-3">Skenario Uji</th>
                <th className="py-2.5 px-4">Hasil yang Diharapkan</th>
              </tr>
            </thead>
            <tbody>
              {DRAFT_QA_CHECKLIST.map((q) => (
                <tr key={q.id} className="border-b border-[#24201C]">
                  <td className="py-2.5 px-4 font-mono text-[#F2C14E] whitespace-nowrap">{q.id}</td>
                  <td className="py-2.5 px-3 text-[#F3EFE8] whitespace-nowrap">{q.area}</td>
                  <td className="py-2.5 px-3 text-[#BDB5AB] min-w-[220px]">{q.scenario}</td>
                  <td className="py-2.5 px-4 text-[#6EC5A0] min-w-[260px]">{q.expected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
