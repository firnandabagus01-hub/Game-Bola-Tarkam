import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { auditAnimationRigCompatibility, type CharacterRigMatch } from '../lib/characterAnimationRetarget';

const LEGACY_RIGS = [
  { name: 'Casual', path: '/models/casual_character.glb' },
  { name: 'Beach', path: '/models/beach_character.glb' },
  { name: 'Hoodie', path: '/models/hoodie_character.glb' },
  { name: 'Punk', path: '/models/punk.glb' },
] as const;

const CANDIDATES = [
  { name: 'Male Child 01', path: '/models/youth/Male_Child_01.glb', kind: 'Kandidat anak' },
  { name: 'Male Child 02', path: '/models/youth/Male_Child_02.glb', kind: 'Kandidat anak' },
  { name: 'Sports Male 02', path: '/models/youth/Sports_Male_02.glb', kind: 'Referensi dewasa · bukan roster' },
] as const;

export function YouthCharacterPreview() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState('Memuat model…');
  const [details, setDetails] = useState<{ height: number; meshes: number; materials: string[] } | null>(null);
  const [animationAudit, setAnimationAudit] = useState<CharacterRigMatch[]>([]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let frame = 0;
    let model: THREE.Group | null = null;
    let dragPointer: number | null = null;
    let previousX = 0;
    let previousY = 0;
    let yaw = Math.PI * 0.12;
    let pitch = 0;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#b7c1bd');
    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
    camera.position.set(0, 1.05, 5.4);
    camera.lookAt(0, 1.05, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.replaceChildren(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';

    scene.add(new THREE.HemisphereLight(0xffffff, 0x58615c, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(3, 5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xdce9ff, 1.0);
    fill.position.set(-4, 2, -3);
    scene.add(fill);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1.25, 48),
      new THREE.MeshStandardMaterial({ color: '#777b70', roughness: 0.96 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.015;
    scene.add(floor);
    const grid = new THREE.GridHelper(4, 20, 0x65716a, 0x87918a);
    grid.position.y = -0.008;
    scene.add(grid);

    const resize = () => {
      if (!host || disposed) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    setStatus('Memuat ' + CANDIDATES[selected].name + '…');
    setDetails(null);
    setAnimationAudit([]);
    loader.load(CANDIDATES[selected].path, (gltf) => {
      if (disposed) {
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.geometry.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((mat) => mat.dispose());
          }
        });
        return;
      }
      model = gltf.scene;
      model.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.frustumCulled = true;
        if (mesh.material) {
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          materials.forEach((material) => {
            const standard = material as THREE.MeshStandardMaterial;
            standard.side = THREE.DoubleSide;
            standard.needsUpdate = true;
          });
        }
      });
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model);
      const rawHeight = bounds.max.y - bounds.min.y;
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = rawHeight > 0.01 ? 2.15 / rawHeight : 1;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
      scene.add(model);
      const meshNames: string[] = [];
      const materialNames = new Set<string>();
      let meshCount = 0;
      model.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        meshCount += 1;
        meshNames.push(mesh.name || '(mesh tanpa nama)');
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => materialNames.add(mat.name || '(material tanpa nama)'));
      });
      setDetails({ height: rawHeight, meshes: meshCount, materials: [...materialNames] });
      const targetBoneNames: string[] = [];
      model.traverse((obj) => {
        const skinned = obj as THREE.SkinnedMesh;
        if (skinned.isSkinnedMesh && skinned.skeleton) {
          skinned.skeleton.bones.forEach((bone) => targetBoneNames.push(bone.name));
        }
      });
      setStatus('Model berhasil dimuat · sedang membandingkan rig dengan empat karakter lama…');
      const loadLegacy = (entry: typeof LEGACY_RIGS[number]) => new Promise<{ name: string; gltf: import('three/addons/loaders/GLTFLoader.js').GLTF }>((resolve, reject) => {
        loader.load(entry.path, (legacy) => resolve({ name: entry.name, gltf: legacy }), undefined, reject);
      });
      Promise.allSettled(LEGACY_RIGS.map(loadLegacy)).then((results) => {
        const audits = results.flatMap((result) => {
          if (result.status !== 'fulfilled') return [];
          const sourceBoneNames: string[] = [];
          result.value.gltf.scene.traverse((obj) => {
            const skinned = obj as THREE.SkinnedMesh;
            if (skinned.isSkinnedMesh && skinned.skeleton) {
              skinned.skeleton.bones.forEach((bone) => sourceBoneNames.push(bone.name));
            }
          });
          const audit = auditAnimationRigCompatibility(
            result.value.name,
            sourceBoneNames,
            targetBoneNames,
            result.value.gltf.animations.length,
          );
          result.value.gltf.scene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            mesh.geometry.dispose();
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            materials.forEach((material) => {
              Object.values(material).forEach((value) => {
                if (value && typeof value === 'object' && 'isTexture' in value && value.isTexture) {
                  (value as THREE.Texture).dispose();
                }
              });
              material.dispose();
            });
          });
          return [audit];
        });
        if (disposed) return;
        setAnimationAudit(audits);
        setStatus('Preview siap · audit kecocokan nama tulang selesai; animasi belum dipindahkan ke model anak.');
      });
    }, undefined, (error) => {
      if (!disposed) setStatus('Gagal memuat GLB: ' + (error instanceof Error ? error.message : 'periksa file /models/youth/'));
    });

    const onDown = (event: PointerEvent) => {
      dragPointer = event.pointerId;
      previousX = event.clientX;
      previousY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (dragPointer !== event.pointerId) return;
      yaw += (event.clientX - previousX) * 0.009;
      pitch = THREE.MathUtils.clamp(pitch + (event.clientY - previousY) * 0.006, -0.55, 0.55);
      previousX = event.clientX;
      previousY = event.clientY;
    };
    const onUp = (event: PointerEvent) => {
      if (dragPointer === event.pointerId) dragPointer = null;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    const animate = () => {
      frame = requestAnimationFrame(animate);
      if (model) {
        model.rotation.y = yaw;
        model.rotation.x = pitch;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => mat.dispose());
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [selected]);

  return (
    <main className="mx-auto max-w-[1100px] space-y-4 px-4 py-6 text-[#F3EFE8] sm:px-6">
      <header className="space-y-2">
        <p className="text-xs font-mono text-[#F2C14E]">QA KARAKTER · PR #144</p>
        <h1 className="text-2xl font-bold">Preview model anak / remaja 3D</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[#BDB5AB]">
          Ini ruang pemeriksaan model GLB asli. Geser model untuk melihat depan, samping, belakang, dan sudut 3/4.
          Tekstur sumber dipertahankan; belum ada penggantian material atau klaim model sudah lolos QA.
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        {CANDIDATES.map((candidate, index) => (
          <button key={candidate.path} type="button" onClick={() => setSelected(index)}
            className={`rounded-md border px-3 py-2 text-left text-sm ${selected === index ? 'border-[#F2C14E] bg-[#3a3020] text-white' : 'border-[#49423a] bg-[#1a1715] text-[#CFC8BE]'}`}>
            <span className="block font-semibold">{candidate.name}</span>
            <span className="block text-[11px] opacity-75">{candidate.kind}</span>
          </button>
        ))}
      </div>
      <section className="overflow-hidden rounded-xl border border-[#49423a] bg-[#b7c1bd]">
        <div ref={hostRef} className="h-[min(64vh,560px)] min-h-[360px] w-full touch-pan-y" />
      </section>
      <p className="text-xs text-[#BDB5AB]" aria-live="polite">{status}</p>
      {details && (
        <section className="grid gap-3 rounded-lg border border-[#39332d] bg-[#191614] p-4 sm:grid-cols-3">
          <div><p className="text-[11px] text-[#A89F94]">Tinggi sumber (unit GLB)</p><p className="font-mono text-lg">{details.height.toFixed(3)}</p></div>
          <div><p className="text-[11px] text-[#A89F94]">Jumlah mesh</p><p className="font-mono text-lg">{details.meshes}</p></div>
          <div><p className="text-[11px] text-[#A89F94]">Material sumber</p><p className="text-sm">{details.materials.join(', ')}</p></div>
        </section>
      )}
      {animationAudit.length > 0 && (
        <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
          <div>
            <h2 className="font-semibold">Audit kecocokan rig animasi</h2>
            <p className="text-xs text-[#A89F94]">Perbandingan nama tulang model lama dengan model terpilih. Ini hanya gerbang kompatibilitas awal, bukan bukti deformasi atau retarget berhasil.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="text-[#A89F94]"><tr><th className="py-2">Model lama</th><th>Tulang cocok</th><th>Tulang sumber</th><th>Klip animasi</th><th>Tulang target belum cocok</th></tr></thead>
              <tbody>{animationAudit.map((audit) => (
                <tr key={audit.sourceName} className="border-t border-[#39332d]">
                  <td className="py-2 font-semibold">{audit.sourceName}</td>
                  <td className="font-mono">{audit.matchedBones}/{audit.targetBones}</td>
                  <td className="font-mono">{audit.sourceBones}</td>
                  <td className="font-mono">{audit.sourceAnimations}</td>
                  <td className="max-w-[240px] text-[#CFC8BE]">{audit.unmatchedTarget.slice(0, 8).join(', ') || '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      <p className="text-xs text-[#A89F94]">
        Audit nama tulang di atas belum memindahkan animasi. Setelah rig kompatibel dipetakan, deformasi sendi, skin-weight, tangan kiper, dan FPS pertandingan tetap wajib diuji.
      </p>
    </main>
  );
}
