import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { CheckCircle2, Download, FileUp, Play, RotateCcw } from 'lucide-react';
import {
  auditLoadedCharacterSkeleton,
  retargetClipToTargetRig,
  verifyRetargetedAnimationClip,
  type AnimationVerificationReport,
} from '../lib/characterAnimationRetarget';

const TARGETS = [
  { id: 'male_child_01', label: 'Male Child 01', url: '/models/youth/Male_Child_01.glb' },
  { id: 'male_child_02', label: 'Male Child 02', url: '/models/youth/Male_Child_02.glb' },
] as const;

type LoadedGltf = { scene: THREE.Object3D; animations: THREE.AnimationClip[] };

export function GeneratorBridge() {
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const frameRef = useRef<number>(0);
  const targetRef = useRef<THREE.Object3D | null>(null);
  const [targetId, setTargetId] = useState<(typeof TARGETS)[number]['id']>('male_child_01');
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceModel, setSourceModel] = useState<LoadedGltf | null>(null);
  const [retargeted, setRetargeted] = useState<THREE.AnimationClip[]>([]);
  const [selectedClip, setSelectedClip] = useState(0);
  const [report, setReport] = useState<AnimationVerificationReport | null>(null);
  const [targetAudit, setTargetAudit] = useState<ReturnType<typeof auditLoadedCharacterSkeleton> | null>(null);
  const [status, setStatus] = useState('Pilih GLB hasil Export dari Character & Motion Generator.');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#b9a18a');
    scene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 6, 4);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100);
    camera.position.set(2.4, 1.8, 4.2);
    camera.lookAt(0, 0.95, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(host.clientWidth || 640, host.clientHeight || 360);
    host.appendChild(renderer.domElement);
    scene.add(new THREE.GridHelper(8, 16, 0x776655, 0x998877));
    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    let previous = performance.now();
    const animate = (now: number) => {
      frameRef.current = requestAnimationFrame(animate);
      const delta = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      mixerRef.current?.update(delta);
      renderer.render(scene, camera);
    };
    frameRef.current = requestAnimationFrame(animate);
    const resize = () => {
      if (!host || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      rendererRef.current.setSize(w, h, false);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    return () => {
      cancelAnimationFrame(frameRef.current);
      observer.disconnect();
      mixerRef.current?.stopAllAction();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
      scene.clear();
      rendererRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  const loadSource = async (file: File) => {
    setBusy(true);
    setStatus('Membaca GLB Generator…');
    setSourceFile(file);
    setRetargeted([]);
    setReport(null);
    try {
      const buffer = await file.arrayBuffer();
      const loader = new GLTFLoader();
      const gltf = await new Promise<LoadedGltf>((resolve, reject) => {
        loader.parse(buffer, '', (value) => resolve({ scene: value.scene, animations: value.animations }), reject);
      });
      setSourceModel(gltf);
      setStatus(`Sumber siap: ${gltf.animations.length} klip, ${file.name}.`);
    } catch (error) {
      setSourceModel(null);
      setStatus(`GLB tidak dapat dibaca: ${String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const runRetarget = async () => {
    if (!sourceModel || !sourceModel.animations.length) {
      setStatus('GLB sumber belum memiliki klip animasi. Ekspor GLB yang menyertakan animasi dari Generator.');
      return;
    }
    setBusy(true);
    setStatus('Memuat karakter asli dan menjalankan retarget…');
    try {
      const targetMeta = TARGETS.find((item) => item.id === targetId)!;
      const response = await fetch(targetMeta.url);
      if (!response.ok) throw new Error(`Karakter asli gagal dimuat (${response.status}).`);
      const buffer = await response.arrayBuffer();
      const loader = new GLTFLoader();
      const gltf = await new Promise<LoadedGltf>((resolve, reject) => {
        loader.parse(buffer, '', (value) => resolve({ scene: value.scene, animations: value.animations }), reject);
      });
      const target = SkeletonUtils.clone(gltf.scene);
      target.updateMatrixWorld(true);
      const audit = auditLoadedCharacterSkeleton(target);
      const output: THREE.AnimationClip[] = [];
      let firstReport: AnimationVerificationReport | null = null;
      for (const clip of sourceModel.animations) {
        const referencePose = sourceModel.animations.find((candidate) => /^(restpose|tpose)$/i.test(candidate.name)) ?? null;
        if (/^(restpose|tpose)$/i.test(clip.name)) continue;
        const result = retargetClipToTargetRig(sourceModel.scene, clip, target, {
          referenceClip: referencePose,
          clipName: `generator_${clip.name.replace(/[^a-z0-9]+/gi, '_')}`,
          sampleFps: 30,
          preserveRootPosition: true,
        });
        const verification = verifyRetargetedAnimationClip(target, result.clip, clip.name, 'legacy');
        if (!firstReport) firstReport = verification;
        output.push(result.clip);
      }
      if (!output.length) throw new Error('Tidak ada klip animasi yang dapat diretargет.');
      const scene = sceneRef.current;
      if (!scene) throw new Error('Viewport belum siap.');
      if (targetRef.current) scene.remove(targetRef.current);
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      targetRef.current = target;
      scene.add(target);
      const bounds = new THREE.Box3().setFromObject(target);
      const height = Math.max(0.1, bounds.max.y - bounds.min.y);
      target.scale.setScalar(1.65 / height);
      target.updateMatrixWorld(true);
      const scaledBounds = new THREE.Box3().setFromObject(target);
      target.position.y -= scaledBounds.min.y;
      target.updateMatrixWorld(true);
      const mixer = new THREE.AnimationMixer(target);
      mixerRef.current = mixer;
      mixer.clipAction(output[0]).play();
      setSelectedClip(0);
      setRetargeted(output);
      setTargetAudit(audit);
      setReport(firstReport);
      setStatus(`Retarget selesai: ${output.length} klip → ${targetMeta.label}. Periksa gerakan sebelum ekspor.`);
    } catch (error) {
      setStatus(`Retarget gagal: ${String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const playClip = (index: number) => {
    const target = targetRef.current;
    if (!target || !retargeted[index]) return;
    mixerRef.current?.stopAllAction();
    const mixer = new THREE.AnimationMixer(target);
    mixerRef.current = mixer;
    mixer.clipAction(retargeted[index]).reset().play();
    setSelectedClip(index);
    setReport(verifyRetargetedAnimationClip(target, retargeted[index], retargeted[index].name, 'legacy'));
  };

  const exportRetargeted = async () => {
    const target = targetRef.current;
    if (!target || !retargeted.length) return;
    setBusy(true);
    try {
      const exporter = new GLTFExporter();
      const result = await new Promise<ArrayBuffer>((resolve, reject) => {
        exporter.parse(target, (value) => {
          if (value instanceof ArrayBuffer) resolve(value);
          else reject(new Error('Exporter tidak menghasilkan GLB biner.'));
        }, reject, { binary: true, animations: retargeted, onlyVisible: true });
      });
      const url = URL.createObjectURL(new Blob([result], { type: 'model/gltf-binary' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `TARKAM_${targetId}_GENERATOR_RETARGET.glb`;
      link.click();
      URL.revokeObjectURL(url);
      setStatus('GLB hasil retarget berhasil diekspor. File ini adalah keluaran untuk QA/integrasi, bukan pengganti aset asli.');
    } catch (error) {
      setStatus(`Ekspor gagal: ${String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 text-[#F3EFE8] sm:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E9A36D]">Generator → Game Bridge</p>
        <h1 className="mt-1 text-2xl font-bold">Integrasi Karakter & Mocap</h1>
        <p className="mt-1 max-w-3xl text-sm text-[#BDB3A7]">Masukkan GLB hasil ekspor Generator. Sistem memuat karakter roster asli, memetakan gerak ke skeleton target, memutar hasilnya, lalu mengekspor GLB retarget untuk pemeriksaan lanjutan.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.8fr)]">
        <div className="overflow-hidden rounded-xl border border-[#3A332D] bg-[#191613]">
          <div ref={hostRef} className="h-[340px] w-full bg-[#b9a18a]" />
          <div className="border-t border-[#3A332D] px-3 py-2 text-xs text-[#CFC4B7]">Preview 3D · model target asli + animasi hasil retarget</div>
        </div>
        <div className="space-y-3 rounded-xl border border-[#3A332D] bg-[#191613] p-4">
          <label className="block text-xs font-semibold text-[#D8CBBE]">Karakter roster tujuan</label>
          <select value={targetId} onChange={(event) => setTargetId(event.target.value as typeof targetId)} className="w-full rounded-md border border-[#51463B] bg-[#26211C] px-3 py-2 text-sm text-white">
            {TARGETS.map((target) => <option key={target.id} value={target.id}>{target.label}</option>)}
          </select>
          <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#80664F] bg-[#211B16] p-4 text-center">
            <FileUp className="h-6 w-6 text-[#E9A36D]" />
            <span className="text-sm font-semibold">Pilih GLB hasil Export Generator</span>
            <span className="text-xs text-[#AFA397]">{sourceFile ? sourceFile.name : 'Format .glb · disarankan ekspor dengan animasi'}</span>
            <input type="file" accept=".glb,model/gltf-binary" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void loadSource(file); }} />
          </label>
          <button type="button" disabled={busy || !sourceModel} onClick={() => void runRetarget()} className="w-full rounded-md bg-[#D95333] px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">{busy ? 'Memproses…' : 'Retarget ke Karakter Asli'}</button>
          <div className="rounded-md bg-[#26211C] p-3 text-xs leading-relaxed text-[#D0C5B8]" role="status">{status}</div>
          {targetAudit && <div className="space-y-1 text-xs text-[#CFC4B7]"><div>Skeleton target: {targetAudit.boneCount} tulang · {targetAudit.meshCount} mesh</div><div>Finger bones: {targetAudit.fingerBoneCount} · Weighted joints: {targetAudit.weightedJoints}</div></div>}
          {report && <div className="rounded-md border border-[#51463B] p-3 text-xs"><div className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-[#77C995]" />Verifikasi klip terpilih: {report.status}</div><div className="mt-1 text-[#CFC4B7]">Track: {report.trackCount} · Joint bergerak: {report.movedJoints} · Penetrasi tanah maks: {(report.maxGroundPenetration * 100).toFixed(1)} cm</div>{report.notes.slice(0, 3).map((note, i) => <p key={i} className="mt-1 text-[#AFA397]">{note}</p>)}</div>}
          {retargeted.length > 0 && <div className="space-y-2"><label className="block text-xs font-semibold text-[#D8CBBE]">Klip hasil retarget ({retargeted.length})</label><select value={selectedClip} onChange={(event) => playClip(Number(event.target.value))} className="w-full rounded-md border border-[#51463B] bg-[#26211C] px-3 py-2 text-sm text-white">{retargeted.map((clip, index) => <option key={clip.uuid} value={index}>{clip.name}</option>)}</select><div className="flex gap-2"><button type="button" onClick={() => playClip(selectedClip)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-[#65513F] px-3 py-2 text-xs"><Play className="h-3.5 w-3.5" />Putar ulang</button><button type="button" disabled={busy} onClick={() => void exportRetargeted()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#427B58] px-3 py-2 text-xs font-semibold disabled:opacity-40"><Download className="h-3.5 w-3.5" />Ekspor GLB</button></div></div>}
          <button type="button" onClick={() => { setSourceFile(null); setSourceModel(null); setRetargeted([]); setReport(null); setTargetAudit(null); if (targetRef.current && sceneRef.current) sceneRef.current.remove(targetRef.current); targetRef.current = null; mixerRef.current?.stopAllAction(); mixerRef.current = null; setStatus('Bridge direset. Pilih GLB Generator untuk mulai lagi.'); }} className="inline-flex items-center gap-2 text-xs text-[#BDB3A7]"><RotateCcw className="h-3.5 w-3.5" />Reset sesi</button>
        </div>
      </div>
    </section>
  );
}
