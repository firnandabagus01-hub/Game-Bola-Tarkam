import { useState } from 'react';
import { ChevronDown, ChevronRight, FileCode2, Folder, FolderOpen, Layers } from 'lucide-react';
import {
  CAMERA_PARAMS,
  COLLISION_LAYERS,
  COLLISION_MATRIX,
  GROUPS_REGISTRY,
  RES_FOLDER_TREE,
  SCENE_BLUEPRINTS,
  SIGNAL_CONTRACTS,
  type ResNode,
  type SceneTreeItem,
} from '../data/godotArchitecture';

interface PhaseAViewProps {
  onOpenScript: (scriptId: string) => void;
}

function FolderNode({
  node,
  depth,
  selectedPath,
  onSelect,
}: {
  node: ResNode;
  depth: number;
  selectedPath: string;
  onSelect: (n: ResNode) => void;
}) {
  const [open, setOpen] = useState(depth < 2);
  const isFolder = node.type === 'folder';
  const isSelected = selectedPath === node.path;

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          if (isFolder) setOpen((v) => !v);
          onSelect(node);
        }}
        style={{ paddingLeft: `${10 + depth * 16}px` }}
        className={`w-full flex items-center gap-2 py-1.5 pr-3 text-left text-xs rounded-md transition-colors cursor-pointer ${
          isSelected
            ? 'bg-[#2B231E] text-[#F3EFE8] font-medium'
            : 'text-[#BDB5AB] hover:bg-[#1E1B18] hover:text-[#F3EFE8]'
        }`}
      >
        {isFolder ? (
          open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#7D746B] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[#7D746B] shrink-0" />
          )
        ) : (
          <span className="w-3.5 shrink-0" aria-hidden="true" />
        )}
        {isFolder ? (
          open ? (
            <FolderOpen className="w-3.5 h-3.5 text-[#E8B86B] shrink-0" />
          ) : (
            <Folder className="w-3.5 h-3.5 text-[#E8B86B] shrink-0" />
          )
        ) : node.type === 'script' ? (
          <FileCode2 className="w-3.5 h-3.5 text-[#6EC5A0] shrink-0" />
        ) : (
          <Layers className="w-3.5 h-3.5 text-[#D95333] shrink-0" />
        )}
        <span className="font-mono truncate">{node.name}</span>
      </button>

      {isFolder && open && node.children && (
        <div>
          {node.children.map((child) => (
            <FolderNode
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedPath={selectedPath}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SceneNodeRow({
  item,
  depth,
  onOpenScript,
}: {
  item: SceneTreeItem;
  depth: number;
  onOpenScript: (scriptId: string) => void;
}) {
  return (
    <>
      <tr className="border-b border-[#25211D] hover:bg-white/[0.02] transition-colors">
        <td className="py-2.5 pr-4 whitespace-nowrap" style={{ paddingLeft: `${14 + depth * 18}px` }}>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-medium text-[#F3EFE8]">{item.name}</span>
            <span className="text-[#8F877D]">{item.nodeClass}</span>
          </div>
        </td>
        <td className="py-2.5 px-3 text-xs font-mono text-[#CFC8BE] whitespace-nowrap">
          {item.groups ? item.groups.join(', ') : '—'}
        </td>
        <td className="py-2.5 px-3 text-xs font-mono text-[#A69E94] whitespace-nowrap">
          {item.collisionLayer ? `L:${item.collisionLayer}` : '—'}
          {item.collisionMask ? ` / M:${item.collisionMask}` : ''}
        </td>
        <td className="py-2.5 px-3 text-xs text-[#BDB5AB] min-w-[260px]">
          <div className="flex items-center justify-between gap-3">
            <span>{item.notes}</span>
            {item.script && (
              <button
                type="button"
                onClick={() => {
                  const id = item.script?.includes('PlayerController')
                    ? 'player_controller'
                    : item.script?.includes('BallController')
                      ? 'ball_controller'
                      : item.script?.includes('MatchController')
                        ? 'match_controller'
                        : item.script?.includes('SkillRing')
                          ? 'skill_ring'
                          : item.script?.includes('CameraFollow')
                            ? 'camera_follow'
                            : '';
                  if (id) onOpenScript(id);
                }}
                className="text-[11px] font-mono text-[#E86E50] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buka skrip
              </button>
            )}
          </div>
        </td>
      </tr>
      {item.children?.map((ch) => (
        <SceneNodeRow key={ch.id} item={ch} depth={depth + 1} onOpenScript={onOpenScript} />
      ))}
    </>
  );
}

export function PhaseAView({ onOpenScript }: PhaseAViewProps) {
  const [selectedFile, setSelectedFile] = useState<ResNode>(RES_FOLDER_TREE);
  const [activeSceneId, setActiveSceneId] = useState<string>('main');
  const [highlightBit, setHighlightBit] = useState<number | null>(null);

  const activeScene = SCENE_BLUEPRINTS.find((s) => s.id === activeSceneId) ?? SCENE_BLUEPRINTS[0];

  const sumBits = (bits: number[]) => bits.reduce((acc, b) => acc + (1 << (b - 1)), 0);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-12">
      {/* Intro Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#2D2925] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs text-[#A89F94]">
            Fase A · Godot 4.3+ Mobile Renderer · Landscape arm64-v8a
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F3EFE8] [text-wrap:balance]">
            Arsitektur Proyek &amp; Scene Tree
          </h1>
          <p className="text-sm text-[#BDB5AB] leading-relaxed">
            Blueprint lengkap struktur <span className="font-mono text-[#F3EFE8]">res://</span>, hierarki node, matriks Collision Layer/Mask bitmask, kontrak grup, alur sinyal, dan tuning kamera follow isometric.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenScript('game_constants')}
          className="px-4 py-2 text-xs font-semibold rounded-md bg-[#211E1B] border border-[#35302B] text-[#F3EFE8] hover:border-[#D95333]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          Lihat Skrip Fase B
        </button>
      </header>

      {/* 01. Struktur Folder res:// */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F3EFE8]">01. Struktur Folder res://</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 rounded-lg border border-[#2D2925] bg-[#161412] p-3 tarkam-scroll max-h-[420px] overflow-auto">
            <FolderNode
              node={RES_FOLDER_TREE}
              depth={0}
              selectedPath={selectedFile.path}
              onSelect={setSelectedFile}
            />
          </div>
          <div className="lg:col-span-7 rounded-lg border border-[#2D2925] bg-[#181614] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs text-[#8F877D]">
                <span>{selectedFile.type === 'folder' ? 'Direktori' : 'Berkas Proyek'}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="font-mono text-[#CFC8BE]">{selectedFile.path}</span>
              </div>
              <h3 className="font-mono text-xl font-semibold text-[#F3EFE8]">{selectedFile.name}</h3>
              <p className="text-sm text-[#CFC8BE] leading-relaxed">{selectedFile.description}</p>
            </div>
            {selectedFile.linkedScriptId ? (
              <div className="pt-4 border-t border-[#2D2925] flex items-center justify-between gap-4">
                <span className="text-xs text-[#A69E94]">Skrip lengkap siap tempel tersedia di Fase B.</span>
                <button
                  type="button"
                  onClick={() => onOpenScript(selectedFile.linkedScriptId!)}
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-[#D95333] hover:bg-[#E46344] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Buka Kode GDScript
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-[#2D2925] text-xs text-[#8F877D]">
                Klik berkas <span className="font-mono text-[#6EC5A0]">.gd</span> atau <span className="font-mono text-[#D95333]">.tscn</span> pada pohon kiri untuk melihat detail atau langsung menuju kodenya.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 02. Scene Tree Inspector */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">02. Hierarki Scene Tree (.tscn)</h2>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#181614] border border-[#2D2925] overflow-x-auto">
            {SCENE_BLUEPRINTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSceneId(s.id)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSceneId === s.id
                    ? 'bg-[#D95333] text-white'
                    : 'text-[#BDB5AB] hover:text-[#F3EFE8]'
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
        </div>

        <p className="text-sm text-[#A89F94]">{activeScene.summary}</p>

        <div className="rounded-lg border border-[#2D2925] bg-[#161412] overflow-x-auto tarkam-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2D2925] bg-[#1A1715] text-xs font-medium text-[#A69E94]">
                <th className="py-2.5 px-4">Node &amp; Kelas</th>
                <th className="py-2.5 px-3">Groups</th>
                <th className="py-2.5 px-3">Collision</th>
                <th className="py-2.5 px-3">Catatan Konfigurasi</th>
              </tr>
            </thead>
            <tbody>
              <SceneNodeRow item={activeScene.root} depth={0} onOpenScript={onOpenScript} />
            </tbody>
          </table>
        </div>
      </section>

      {/* 03. Collision Layer & Mask Bitmask Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">03. Matriks Collision Layer &amp; Mask (3D Physics)</h2>
          <span className="text-xs text-[#8F877D]">Klik nomor layer di bawah untuk menyorot relasinya.</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {COLLISION_LAYERS.map((l) => (
            <button
              key={l.bit}
              type="button"
              onClick={() => setHighlightBit((prev) => (prev === l.bit ? null : l.bit))}
              className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                highlightBit === l.bit
                  ? 'border-[#D95333] bg-[#2D1B17] text-[#F3EFE8]'
                  : 'border-[#2D2925] bg-[#181614] text-[#CFC8BE] hover:border-[#4B443C]'
              }`}
            >
              <span className="font-mono font-semibold tabular-nums mr-1.5" style={{ color: l.color }}>
                L{l.bit} ({l.value})
              </span>
              <span>{l.name}</span>
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-[#2D2925] bg-[#161412] overflow-x-auto tarkam-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2D2925] bg-[#1A1715] text-xs font-medium text-[#A69E94]">
                <th className="py-2.5 px-4">Entitas</th>
                <th className="py-2.5 px-3">Layer Bit</th>
                <th className="py-2.5 px-3">Mask Bit</th>
                <th className="py-2.5 px-3 text-right">Nilai Layer / Mask</th>
                <th className="py-2.5 px-4">Alasan Desain</th>
              </tr>
            </thead>
            <tbody>
              {COLLISION_MATRIX.map((row) => {
                const isHit =
                  highlightBit === null ||
                  row.layerBits.includes(highlightBit) ||
                  row.maskBits.includes(highlightBit);
                return (
                  <tr
                    key={row.entity}
                    className={`border-b border-[#25211D] transition-opacity ${
                      isHit ? 'opacity-100' : 'opacity-35'
                    }`}
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="text-xs font-mono font-medium text-[#F3EFE8]">{row.entity}</div>
                      <div className="text-[11px] text-[#8F877D]">{row.nodeType}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#F2C14E] whitespace-nowrap">
                      {row.layerBits.map((b) => `L${b}`).join(', ')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#6EC5A0] whitespace-nowrap">
                      {row.maskBits.length > 0 ? row.maskBits.map((b) => `L${b}`).join(', ') : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-right tabular-nums text-[#CFC8BE] whitespace-nowrap">
                      {sumBits(row.layerBits)} / {sumBits(row.maskBits)}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#BDB5AB] min-w-[260px]">{row.notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 04. Groups, Signal Flow & CameraFollow */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">04. Registri Groups</h2>
          <div className="divide-y divide-[#25211D] border-t border-b border-[#2D2925]">
            {GROUPS_REGISTRY.map((g) => (
              <div key={g.name} className="py-3 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F2C14E]">{g.name}</span>
                  <span className="text-xs text-[#8F877D]">{g.attachedTo}</span>
                </div>
                <p className="text-xs text-[#BDB5AB]">{g.usage}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">05. Kontrak Sinyal Utama</h2>
          <div className="divide-y divide-[#25211D] border-t border-b border-[#2D2925]">
            {SIGNAL_CONTRACTS.map((sig) => (
              <div key={sig.signalName} className="py-3 flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-medium text-[#F3EFE8]">{sig.emitter}</span>
                  <span className="text-[#6F675E]" aria-hidden="true">→</span>
                  <span className="font-mono text-[#E86E50]">{sig.signalName}</span>
                </div>
                <p className="text-xs text-[#BDB5AB]">
                  <span className="text-[#8F877D]">Penerima: {sig.receiver} · </span>
                  {sig.purpose}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 06. CameraFollow Parameter Spec */}
      <section className="space-y-4 pb-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#F3EFE8]">06. Spesifikasi Kamera Isometric &amp; Look-Ahead</h2>
          <button
            type="button"
            onClick={() => onOpenScript('camera_follow')}
            className="text-xs font-mono text-[#E86E50] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka CameraFollow.gd
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 border-t border-[#2D2925] pt-5">
          {CAMERA_PARAMS.map((cp) => (
            <div key={cp.label} className="space-y-1">
              <p className="text-xs text-[#8F877D]">{cp.label}</p>
              <p className="font-mono text-base font-semibold tabular-nums text-[#F3EFE8]">{cp.value}</p>
              <p className="text-xs text-[#BDB5AB] leading-relaxed">{cp.note}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
