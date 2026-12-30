import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import {
  ANDROID_QA_CHECKLIST,
  ROADMAP_PHASES,
  type RoadmapPhase,
} from '../data/godotArchitecture';
import { GODOT_SCRIPTS } from '../data/godotScripts';
import { GODOT_PHASE_C_FILES, GODOT_PHASE_C_SCRIPTS } from '../data/godotPhaseC';
import {
  GODOT_PHASE_D_FILES,
  GODOT_PHASE_D_README,
  GODOT_PHASE_D_SCRIPTS,
} from '../data/godotPhaseD';
import { GODOT_PHASE_E_FILES, GODOT_PHASE_E_README } from '../data/godotPhaseE';
import { GODOT_PHASE_F_FILES, GODOT_PHASE_F_README } from '../data/godotPhaseF';
import { getGodotAudioAssets } from '../lib/godotAudioAssets';

interface RoadmapViewProps {
  onNavigateTab: (tab: 'arena' | 'faseA' | 'faseB') => void;
  onOpenScript: (scriptId: string) => void;
  onDownloadBundle: () => void;
}

type StatusFilter = 'all' | 'siap' | 'parsial';

interface BundleResource {
  path: string;
  content: string;
}

const QA_STORAGE_KEY = 'tarkam-roadmap-qa-v1';

const GODOT_AUDIO_MANIFEST = getGodotAudioAssets()
  .map((a) => `- res://${a.path}  (${a.label}, ${a.durationSec.toFixed(2)}s, ${a.bytes.length} bytes, 16-bit PCM mono WAV)`)
  .join('\n');

const PHASE_RESOURCES: Partial<Record<RoadmapPhase['phaseId'], BundleResource[]>> = {
  C: GODOT_PHASE_C_FILES,
  D: [
    ...GODOT_PHASE_D_FILES,
    { path: 'assets/audio/SFX_MANIFEST.txt', content: `5 berkas SFX biner disertakan langsung dalam ZIP:\n${GODOT_AUDIO_MANIFEST}\n` },
    { path: 'README_FASE_D.md', content: GODOT_PHASE_D_README },
  ],
  E: [...GODOT_PHASE_E_FILES, { path: 'README_FASE_E.md', content: GODOT_PHASE_E_README }],
  F: [...GODOT_PHASE_F_FILES, { path: 'README_FASE_F.md', content: GODOT_PHASE_F_README }],
};

export function RoadmapView({
  onNavigateTab,
  onOpenScript,
  onDownloadBundle,
}: RoadmapViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [expandedPhase, setExpandedPhase] = useState<RoadmapPhase['phaseId'] | null>(null);
  const [selectedResourceByPhase, setSelectedResourceByPhase] = useState<Record<string, string>>({});
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [qaChecked, setQaChecked] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(QA_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(QA_STORAGE_KEY, JSON.stringify(qaChecked));
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions).
    }
  }, [qaChecked]);

  const extraPhaseFiles = [
    ...GODOT_PHASE_C_FILES,
    ...GODOT_PHASE_D_FILES,
    ...GODOT_PHASE_E_FILES,
    ...GODOT_PHASE_F_FILES,
  ];
  const extraScriptCount = extraPhaseFiles.filter((f) => f.path.endsWith('.gd')).length;
  const totalScripts =
    GODOT_SCRIPTS.length +
    GODOT_PHASE_C_SCRIPTS.length +
    GODOT_PHASE_D_SCRIPTS.length +
    extraScriptCount;
  const totalResources =
    extraPhaseFiles.length - extraScriptCount + getGodotAudioAssets().length;

  const readyCount = ROADMAP_PHASES.filter((p) => p.status === 'siap').length;
  const partialCount = ROADMAP_PHASES.filter((p) => p.status === 'parsial').length;
  const qaDoneCount = ANDROID_QA_CHECKLIST.filter((item) => Boolean(qaChecked[item.id])).length;

  const visiblePhases = useMemo(() => {
    if (filter === 'all') return ROADMAP_PHASES;
    return ROADMAP_PHASES.filter((p) => p.status === filter);
  }, [filter]);

  const groupedQa = useMemo(() => {
    const groups = new Map<string, typeof ANDROID_QA_CHECKLIST>();
    for (const item of ANDROID_QA_CHECKLIST) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries());
  }, []);

  const handleCopy = async (path: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedPath(path);
      window.setTimeout(() => {
        setCopiedPath((prev) => (prev === path ? null : prev));
      }, 1500);
    } catch {
      // Clipboard API may be unavailable inside restricted iframes.
    }
  };

  const handlePhasePrimaryAction = (phase: RoadmapPhase) => {
    if (phase.phaseId === 'A') {
      onNavigateTab('faseA');
      return;
    }
    if (phase.targetScriptId) {
      onOpenScript(phase.targetScriptId);
      return;
    }
    setExpandedPhase((prev) => (prev === phase.phaseId ? null : phase.phaseId));
  };

  const toggleQaItem = (id: string) => {
    setQaChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetQaChecklist = () => {
    setQaChecked({});
  };

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-8 space-y-8">
      <header className="space-y-4 border-b border-[#2D2925] pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs text-[#A89F94]">
              Bola Tarkam 3D Arcade · Status Nyata Proyek Godot 4.3+
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F3EFE8] [text-wrap:balance]">
              Roadmap Teknis Fase A–F
            </h1>
            <p className="text-sm text-[#BDB5AB] leading-relaxed">
              Seluruh kode, scene pertandingan, <span className="font-mono text-[#E8E2D8]">project.godot</span>, 5 aset SFX <span className="font-mono text-[#E8E2D8]">.wav</span>, template <span className="font-mono text-[#E8E2D8]">export_presets.cfg</span>, <span className="font-mono text-[#E8E2D8]">PerfMonitor.gd</span>, dekorasi kampung, 4 tim <span className="font-mono text-[#E8E2D8]">.tres</span>, dan <span className="font-mono text-[#E8E2D8]">MiniTournament.gd</span> kini sudah lengkap di paket ZIP. Hanya pengujian fisik 16 skenario QA pada perangkat Android nyata dan penandatanganan keystore lokal yang tersisa di sisi Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onDownloadBundle}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-[#D95333] hover:bg-[#E46344] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Paket Godot A–F (.zip)</span>
          </button>
        </div>

        {/* Summary & filter row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#CFC8BE] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#6EC5A0]" />
              <span>{readyCount} lengkap siap pakai</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-[#F2C14E]" />
              <span>{partialCount} siap diuji / lanjutan</span>
            </span>
            <span className="text-[#8F877D]">
              {totalScripts} skrip GDScript · {totalResources} scene/config/asset · QA {qaDoneCount}/{ANDROID_QA_CHECKLIST.length}
            </span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-md border border-[#2D2925] bg-[#161412] self-start sm:self-auto">
            {(
              [
                { key: 'all', label: 'Semua (6)' },
                { key: 'siap', label: `Lengkap (${readyCount})` },
                { key: 'parsial', label: `Lanjutan (${partialCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  filter === opt.key
                    ? 'bg-[#2A231E] text-[#F3EFE8]'
                    : 'text-[#9B9287] hover:text-[#F3EFE8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Phase cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visiblePhases.map((phase) => {
          const isReady = phase.status === 'siap';
          const isPartial = phase.status === 'parsial';
          const resources = PHASE_RESOURCES[phase.phaseId] ?? [];
          const hasResources = resources.length > 0;
          const isExpanded = expandedPhase === phase.phaseId;
          const selectedPath =
            selectedResourceByPhase[phase.phaseId] ?? resources[0]?.path ?? '';
          const activeResource =
            resources.find((r) => r.path === selectedPath) ?? resources[0];

          return (
            <article
              key={phase.code}
              className={`rounded-lg border p-6 flex flex-col justify-between gap-5 ${
                isReady
                  ? 'border-[#3C332B] bg-[#191614]'
                  : isPartial
                    ? 'border-[#3A3122] bg-[#171412]'
                    : 'border-[#25211D] bg-[#151311]'
              } ${isExpanded ? 'md:col-span-2' : ''}`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F2C14E]">
                    {phase.code}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs ${
                      isReady
                        ? 'text-[#6EC5A0]'
                        : isPartial
                          ? 'text-[#F2C14E]'
                          : 'text-[#8F877D]'
                    }`}
                  >
                    {isReady ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : isPartial ? (
                      <Wrench className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    <span>{phase.statusLabel}</span>
                  </span>
                </div>

                <h2 className="font-display text-2xl font-bold text-[#F3EFE8]">
                  {phase.title}
                </h2>
                <p className="text-xs text-[#BDB5AB] leading-relaxed">{phase.summary}</p>

                <ul className="pt-2 space-y-1.5 border-t border-[#25211D] text-xs text-[#CFC8BE]">
                  {phase.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="text-[#6EC5A0] mt-0.5" aria-hidden="true">
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {phase.pendingItems && phase.pendingItems.length > 0 && (
                  <div className="pt-2.5 space-y-1.5 border-t border-[#25211D]">
                    <p className="text-[11px] font-medium text-[#A89F94]">
                      Masih perlu diselesaikan:
                    </p>
                    <ul className="space-y-1 text-xs text-[#D9B87A]">
                      {phase.pendingItems.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="text-[#D95333] mt-0.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {isExpanded && activeResource && (
                  <div className="mt-3 rounded-md border border-[#2D2925] bg-[#11100F] overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#25211D] bg-[#151311]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {resources.map((res) => (
                          <button
                            key={res.path}
                            type="button"
                            onClick={() =>
                              setSelectedResourceByPhase((prev) => ({
                                ...prev,
                                [phase.phaseId]: res.path,
                              }))
                            }
                            className={`px-2 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                              res.path === activeResource.path
                                ? 'bg-[#2A231E] text-[#F2C14E]'
                                : 'text-[#9B9287] hover:text-[#F3EFE8]'
                            }`}
                          >
                            {res.path.split('/').pop()}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(activeResource.path, activeResource.content)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#35302B] text-[11px] text-[#CFC8BE] hover:text-white hover:border-[#D95333]/60 transition-colors cursor-pointer"
                      >
                        {copiedPath === activeResource.path ? (
                          <>
                            <Check className="w-3 h-3 text-[#6EC5A0]" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="px-3 py-1.5 border-b border-[#201D1A] text-[11px] font-mono text-[#8F877D]">
                      res://{activeResource.path}
                    </div>
                    <pre className="p-3 text-[11px] font-mono text-[#DED8CF] overflow-x-auto max-h-72 tarkam-scroll whitespace-pre-wrap break-words">
                      {activeResource.content}
                    </pre>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2D2925]">
                {(phase.actionLabel || phase.phaseId === 'A') && (
                  <button
                    type="button"
                    onClick={() => handlePhasePrimaryAction(phase)}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#E86E50] hover:text-[#F28C72] transition-colors cursor-pointer"
                  >
                    <span>{phase.actionLabel ?? `Buka ${phase.code}`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {hasResources && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPhase((prev) =>
                        prev === phase.phaseId ? null : phase.phaseId,
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#BDB5AB] hover:text-[#F3EFE8] transition-colors cursor-pointer ml-auto"
                  >
                    <span>
                      {isExpanded
                        ? 'Tutup berkas'
                        : `Lihat ${resources.length} berkas`}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Interactive 16-scenario Android QA Checklist for Phase F */}
      <section className="rounded-lg border border-[#2D2925] bg-[#161412] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#25211D] pb-4">
          <div className="space-y-1">
            <p className="font-mono text-xs text-[#F2C14E]">
              Fase F · Checklist QA Perangkat Android Nyata
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F3EFE8]">
              16 Skenario Validasi Pertandingan
            </h2>
            <p className="text-xs text-[#A89F94]">
              Progres tersimpan lokal di browser ini agar Anda dapat mencentang hasil uji satu per satu pada perangkat Android.
            </p>
          </div>
          <div className="flex items-center gap-4 self-start sm:self-auto">
            <span className="font-mono text-xs text-[#6EC5A0] tabular-nums">
              {qaDoneCount}/{ANDROID_QA_CHECKLIST.length} lulus
            </span>
            <button
              type="button"
              onClick={resetQaChecklist}
              disabled={qaDoneCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#35302B] text-xs text-[#BDB5AB] hover:text-[#F3EFE8] hover:border-[#D95333]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Thin progress bar */}
        <div className="h-1.5 w-full rounded-full bg-[#24201C] overflow-hidden">
          <div
            className="h-full bg-[#6EC5A0] transition-all duration-300"
            style={{
              width: `${Math.round((qaDoneCount / ANDROID_QA_CHECKLIST.length) * 100)}%`,
            }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {groupedQa.map(([category, items]) => (
            <div key={category} className="space-y-2.5">
              <h3 className="text-xs font-semibold tracking-wide uppercase text-[#A89F94]">
                {category}
              </h3>
              <ul className="space-y-2">
                {items.map((item) => {
                  const checked = Boolean(qaChecked[item.id]);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleQaItem(item.id)}
                        className={`w-full text-left rounded-md border p-3 flex items-start gap-3 transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#2E5942] bg-[#16221B]'
                            : 'border-[#26221E] bg-[#1B1816] hover:border-[#3D352E]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded shrink-0 flex items-center justify-center border ${
                            checked
                              ? 'border-[#6EC5A0] bg-[#6EC5A0] text-[#11100F]'
                              : 'border-[#574D43] bg-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span className="space-y-0.5">
                          <span
                            className={`block text-xs font-semibold ${
                              checked
                                ? 'text-[#9AD4B5] line-through'
                                : 'text-[#F3EFE8]'
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="block text-[11px] text-[#9E958A] leading-relaxed">
                            {item.expected}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
