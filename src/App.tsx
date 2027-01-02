import { useState } from 'react';
import { Download } from 'lucide-react';
import { GODOT_SCRIPTS, SETUP_README_MD } from './data/godotScripts';
import { GODOT_PHASE_C_FILES, GODOT_PHASE_C_SCRIPTS } from './data/godotPhaseC';
import { GODOT_PHASE_D_FILES, GODOT_PHASE_D_README, GODOT_PHASE_D_SCRIPTS } from './data/godotPhaseD';
import { GODOT_PHASE_E_FILES, GODOT_PHASE_E_README } from './data/godotPhaseE';
import { GODOT_PHASE_F_FILES, GODOT_PHASE_F_README } from './data/godotPhaseF';
import { getGodotAudioAssets } from './lib/godotAudioAssets';
import { buildZipBlob, triggerDownload } from './lib/zipBuilder';
import { TarkamArena3D, type ArenaMatchResult, type TrainingDrill, type CareerPlayerConfig } from './components/TarkamArena3D';
import { GameModes } from './components/GameModes';
import { PhaseAView } from './components/PhaseAView';
import { PhaseBView } from './components/PhaseBView';
import { RoadmapView } from './components/RoadmapView';
import { WorkDraftView } from './components/WorkDraftView';
import { YouthCharacterPreview } from './components/YouthCharacterPreview';
import { GeneratorBridge } from './components/GeneratorBridge';

type TabKey = 'modes' | 'arena' | 'draft' | 'characters' | 'generatorBridge' | 'faseA' | 'faseB' | 'roadmap';

const NAV_ITEMS: { key: TabKey; label: string }[] = [
  { key: 'modes', label: 'Mode Game' },
  { key: 'arena', label: 'Arena 3D' },
  { key: 'draft', label: 'Draft Kerja' },
  { key: 'characters', label: 'QA Karakter' },
  { key: 'generatorBridge', label: 'Generator → Game' },
  { key: 'faseA', label: 'Fase A' },
  { key: 'faseB', label: 'Fase B' },
  { key: 'roadmap', label: 'Peta A–F' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('modes');
  const [selectedScriptId, setSelectedScriptId] = useState<string>('player_controller');
  const [lastMatchResult, setLastMatchResult] = useState<ArenaMatchResult | null>(null);
  const [arenaTeamNames, setArenaTeamNames] = useState<[string, string] | undefined>(undefined);
  const [trainingDrill, setTrainingDrill] = useState<TrainingDrill | undefined>(undefined);
  const [careerSquad, setCareerSquad] = useState<CareerPlayerConfig[] | undefined>(undefined);
  const [derbyMode, setDerbyMode] = useState(false);
  const [knockoutMode, setKnockoutMode] = useState(false);

  const handleOpenScript = (scriptId: string) => {
    setSelectedScriptId(scriptId);
    setActiveTab('faseB');
  };

  const handleDownloadBundle = () => {
    const entries = [
      ...GODOT_SCRIPTS.map((s) => ({ path: s.zipPath, content: s.code })),
      ...GODOT_PHASE_C_SCRIPTS.map((s) => ({ path: s.zipPath, content: s.code })),
      ...GODOT_PHASE_D_SCRIPTS.map((s) => ({ path: s.zipPath, content: s.code })),
      ...GODOT_PHASE_C_FILES,
      ...GODOT_PHASE_D_FILES,
      ...GODOT_PHASE_E_FILES,
      ...GODOT_PHASE_F_FILES,
      ...getGodotAudioAssets().map((asset) => ({ path: asset.path, content: asset.bytes })),
      { path: 'README_FASE_F.md', content: GODOT_PHASE_F_README },
      { path: 'README_SETUP_FASE_ABC.md', content: SETUP_README_MD },
      { path: 'README_FASE_D.md', content: GODOT_PHASE_D_README },
      { path: 'README_FASE_E.md', content: GODOT_PHASE_E_README },
    ];
    const zipBlob = buildZipBlob(entries);
    triggerDownload(zipBlob, 'bola_tarkam_godot4_fase_abcdef.zip');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#11100F] text-[#F3EFE8]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 px-6 flex items-center justify-between gap-8 border-b border-[#2D2925] bg-[#141210]">
        <button
          type="button"
          onClick={() => { setArenaTeamNames(undefined); setTrainingDrill(undefined); setCareerSquad(undefined); setDerbyMode(false); setKnockoutMode(false); setActiveTab('arena'); }}
          className="font-display text-2xl font-bold tracking-wide text-[#F3EFE8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Bola Tarkam Studio
        </button>

        <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === 'arena') {
                    setArenaTeamNames(undefined);
                    setTrainingDrill(undefined);
                    setCareerSquad(undefined);
                    setDerbyMode(false);
                    setKnockoutMode(false);
                  }
                  setActiveTab(item.key);
                }}
                className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#D95333] text-[#F3EFE8]'
                    : 'border-transparent text-[#A89F94] hover:text-[#F3EFE8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={handleDownloadBundle}
          className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#D95333] hover:bg-[#E46344] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh Paket .zip</span>
        </button>
      </header>

      <main className="flex-1">
        <div className={activeTab === 'modes' ? 'block' : 'hidden'}><GameModes onOpenArena={(teams, drill, squad, derby, knockout) => { setArenaTeamNames(teams); setTrainingDrill(drill); setCareerSquad(squad); setDerbyMode(Boolean(derby)); setKnockoutMode(Boolean(knockout)); setActiveTab('arena'); }} matchResult={lastMatchResult} onConsumeMatchResult={() => setLastMatchResult(null)} /></div>

        {activeTab === 'arena' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 h-[calc(100vh-65px)] min-h-[580px] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A89F94] shrink-0">
              <span>
                Bola Tarkam 3D · Kebun Bambu Edition · Karakter anak kampung, aturan lengkap &amp; kamera Total Football
              </span>
              <span className="font-mono text-[#CFC8BE] hidden md:inline">
                WASD · Shift Lari · Space Oper/Tekan · Q Terobos/Ganti · K Tembak/Tekel · E Jurus/Pres 2
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <TarkamArena3D onMatchComplete={setLastMatchResult} teamNames={arenaTeamNames} trainingDrill={trainingDrill} careerSquad={careerSquad} derbyMode={derbyMode} knockoutMode={knockoutMode} />
            </div>
          </div>
        )}

        {activeTab === 'draft' && <WorkDraftView onOpenArena={() => setActiveTab('arena')} />}

        {activeTab === 'characters' && <YouthCharacterPreview />}

        {activeTab === 'generatorBridge' && <GeneratorBridge />}

        {activeTab === 'faseA' && <PhaseAView onOpenScript={handleOpenScript} />}

        {activeTab === 'faseB' && (
          <PhaseBView
            selectedScriptId={selectedScriptId}
            onSelectScript={setSelectedScriptId}
            onOpenArena={() => setActiveTab('arena')}
          />
        )}

        {activeTab === 'roadmap' && (
          <RoadmapView
            onNavigateTab={(t) => setActiveTab(t)}
            onOpenScript={handleOpenScript}
            onDownloadBundle={handleDownloadBundle}
          />
        )}
      </main>
    </div>
  );
}
