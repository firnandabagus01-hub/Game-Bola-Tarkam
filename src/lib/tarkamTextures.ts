import * as THREE from 'three';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createRedEarthPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const rand = seededRand(4207);

  // Authentic Indonesian village red-earth / terracotta laterite base (tanah merah kecokelatan)
  ctx.fillStyle = '#9F5E38';
  ctx.fillRect(0, 0, w, h);

  // Broad irregular soil density & moisture wash so the surface never looks flat or tiled
  const drawPatch = (cx: number, cy: number, rx: number, ry: number, color: string, alpha: number, rot = 0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, ry / Math.max(1, rx));
    const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    grad.addColorStop(0, color);
    grad.addColorStop(0.58, color);
    grad.addColorStop(1, 'rgba(130, 72, 42, 0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Large organic shifts between sun-baked dusty ochre and richer damp red clay
  for (let i = 0; i < 42; i++) {
    const pick = rand();
    const color =
      pick < 0.36 ? '#BA7648' : pick < 0.68 ? '#7F4427' : pick < 0.88 ? '#C98A5B' : '#6A3820';
    drawPatch(
      rand() * w,
      rand() * h,
      65 + rand() * 145,
      40 + rand() * 95,
      color,
      0.16 + rand() * 0.24,
      (rand() - 0.5) * 1.4
    );
  }

  // Soft golden afternoon sunlight gradient across the kampung field
  const sunWash = ctx.createLinearGradient(0, 0, w, h);
  sunWash.addColorStop(0, 'rgba(255, 224, 152, 0.16)');
  sunWash.addColorStop(0.5, 'rgba(255, 232, 180, 0.03)');
  sunWash.addColorStop(1, 'rgba(54, 24, 14, 0.20)');
  ctx.fillStyle = sunWash;
  ctx.fillRect(0, 0, w, h);

  // Heavily compacted dusty play zones: center circle, both penalty boxes, goal mouths & central lane
  drawPatch(w * 0.5, h * 0.5, 165, 128, '#C88D5E', 0.48);
  drawPatch(w * 0.5, h * 0.5, 92, 74, '#D69F71', 0.38);
  drawPatch(w * 0.10, h * 0.5, 138, 178, '#BD7B4D', 0.52);
  drawPatch(w * 0.90, h * 0.5, 138, 178, '#BD7B4D', 0.52);
  drawPatch(w * 0.065, h * 0.5, 76, 114, '#D7A072', 0.52);
  drawPatch(w * 0.935, h * 0.5, 76, 114, '#D7A072', 0.52);
  // Subtle damp shaded depressions near corners & outer sidelines where sparse grass grows
  drawPatch(w * 0.08, h * 0.12, 115, 78, '#6B3D24', 0.38);
  drawPatch(w * 0.92, h * 0.12, 115, 78, '#6B3D24', 0.38);
  drawPatch(w * 0.08, h * 0.88, 115, 78, '#6B3D24', 0.38);
  drawPatch(w * 0.92, h * 0.88, 115, 78, '#6B3D24', 0.38);
  drawPatch(w * 0.24, h * 0.05, 155, 58, '#5C6D2F', 0.26);
  drawPatch(w * 0.76, h * 0.05, 155, 58, '#5C6D2F', 0.26);
  drawPatch(w * 0.28, h * 0.95, 165, 62, '#5A6A2D', 0.28);
  drawPatch(w * 0.74, h * 0.95, 165, 62, '#5A6A2D', 0.28);

  // Subtle worn footpath ruts & sliding streaks connecting both penalty boxes
  for (let i = 0; i < 16; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(222, 174, 126, 0.16)' : 'rgba(84, 42, 22, 0.15)';
    ctx.lineWidth = 4 + rand() * 14;
    ctx.lineCap = 'round';
    const y = 74 + rand() * (h - 148);
    const xStart = 36 + rand() * 140;
    const xEnd = w - 36 - rand() * 140;
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.quadraticCurveTo(w * 0.5 + (rand() - 0.5) * 90, y + (rand() - 0.5) * 58, xEnd, y + (rand() - 0.5) * 32);
    ctx.stroke();
  }

  // Footprint scuffs & cleat marks visible when the camera gets close
  for (let i = 0; i < 950; i++) {
    const fx = 30 + rand() * (w - 60);
    const fy = 26 + rand() * (h - 52);
    const angle = rand() * Math.PI * 2;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(angle);
    ctx.fillStyle = rand() < 0.58 ? 'rgba(72, 34, 18, 0.22)' : 'rgba(226, 182, 134, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2 + rand() * 4.5, 1.4 + rand() * 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fine mineral grit, dry dust specs & tiny laterite pebbles for sharp close-up realism
  for (let i = 0; i < 9000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const sz = 0.8 + rand() * 2.2;
    const pick = rand();
    ctx.fillStyle =
      pick < 0.34
        ? 'rgba(66, 31, 17, 0.26)'
        : pick < 0.7
          ? 'rgba(232, 192, 146, 0.22)'
          : pick < 0.92
            ? 'rgba(138, 72, 36, 0.25)'
            : 'rgba(186, 178, 162, 0.28)';
    ctx.fillRect(x, y, sz, sz);
  }

  // Organic grass-fringe border bleeding slightly inward from touchlines (reinforced by 3D grass tufts!)
  for (let i = 0; i < 240; i++) {
    const edge = Math.floor(rand() * 4);
    const x = edge === 0 ? rand() * 58 : edge === 1 ? w - rand() * 58 : rand() * w;
    const y = edge === 2 ? rand() * 42 : edge === 3 ? h - rand() * 42 : rand() * h;
    drawPatch(x, y, 12 + rand() * 24, 9 + rand() * 18, rand() < 0.5 ? '#4E6B29' : '#6A8434', 0.28 + rand() * 0.26);
  }

  // Hand-chalked village pitch lines (proportional to 72x46m arena inside mesh plane)
  const padX = 28;
  const padY = 24;
  const fw = w - padX * 2;
  const fh = h - padY * 2;

  // Soft outer dust halo under chalk
  ctx.strokeStyle = 'rgba(246, 232, 206, 0.28)';
  ctx.lineWidth = 10.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeRect(padX, padY, fw, fh);

  ctx.strokeStyle = 'rgba(248, 243, 232, 0.90)';
  ctx.lineWidth = 6.8;
  ctx.strokeRect(padX, padY, fw, fh);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(w / 2, padY);
  ctx.lineTo(w / 2, h - padY);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 242, 228, 0.92)';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty boxes
  const penW = 148;
  const penH = 290;
  ctx.strokeRect(padX, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(w - padX - penW, h / 2 - penH / 2, penW, penH);

  // Penalty spots & arcs
  ctx.beginPath();
  ctx.arc(padX + 108, h / 2, 6, 0, Math.PI * 2);
  ctx.arc(w - padX - 108, h / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(padX + 108, h / 2, 62, -0.82, 0.82);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w - padX - 108, h / 2, 62, Math.PI - 0.82, Math.PI + 0.82);
  ctx.stroke();

  // Corner arcs
  const cr = 24;
  ctx.beginPath();
  ctx.arc(padX, padY, cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX, padY, cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX, h - padY, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, h - padY, cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // Natural scuffing where feet wear chalk into the red clay
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = rand() < 0.65 ? 'rgba(154, 92, 54, 0.36)' : 'rgba(110, 58, 30, 0.28)';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  attachGroundSurfaceMaps(tex, 2.8);
  return tex;
}

export function createOuterGrassTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(9001);
  ctx.fillStyle = '#4A6631';
  ctx.fillRect(0, 0, size, size);
  // Broad irregular color variation prevents the village ground from reading as a tiled carpet.
  for (let i = 0; i < 1150; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 3 + rand() * 15;
    const ry = 2 + rand() * 8;
    const pick = rand();
    ctx.fillStyle = pick < 0.48 ? 'rgba(112, 139, 66, 0.22)' : pick < 0.72 ? 'rgba(42, 66, 29, 0.22)' : 'rgba(151, 126, 73, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine grass blades and occasional dry-earth flecks add detail at low camera angles.
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 1.5 + rand() * 5.5;
    ctx.strokeStyle = rand() < 0.52 ? 'rgba(169, 184, 99, 0.20)' : 'rgba(35, 53, 27, 0.22)';
    ctx.lineWidth = 0.55 + rand() * 0.65;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 2.2, y - len);
    ctx.stroke();
  }
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = 'rgba(174, 126, 73, 0.20)';
    ctx.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  attachGroundSurfaceMaps(tex, 3.1);
  return tex;
}

function attachGroundSurfaceMaps(texture: THREE.CanvasTexture, strength = 2.8): void {
  const source = texture.image as HTMLCanvasElement;
  const width = source.width;
  const height = source.height;
  const sourceCtx = source.getContext('2d');
  if (!sourceCtx) return;
  const pixels = sourceCtx.getImageData(0, 0, width, height).data;
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = width;
  normalCanvas.height = height;
  const normalCtx = normalCanvas.getContext('2d')!;
  const normalImage = normalCtx.createImageData(width, height);
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImage = roughCtx.createImageData(width, height);
  const lum = (x: number, y: number) => {
    const i = (Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))) * 4;
    return (pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114) / 255;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      normalImage.data[i] = (nx * inv * 0.5 + 0.5) * 255;
      normalImage.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      normalImage.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      normalImage.data[i + 3] = 255;
      const rough = Math.max(0.72, Math.min(1, 0.96 - Math.abs(lum(x, y) - 0.48) * 0.16));
      roughImage.data[i] = rough * 255;
      roughImage.data[i + 1] = rough * 255;
      roughImage.data[i + 2] = rough * 255;
      roughImage.data[i + 3] = 255;
    }
  }
  normalCtx.putImageData(normalImage, 0, 0);
  roughCtx.putImageData(roughImage, 0, 0);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  for (const map of [normalMap, roughnessMap]) {
    map.wrapS = texture.wrapS;
    map.wrapT = texture.wrapT;
    map.repeat.copy(texture.repeat);
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = true;
  }
  normalMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  texture.userData.normalMap = normalMap;
  texture.userData.roughnessMap = roughnessMap;
}

export function createGroundMaterial(texture: THREE.CanvasTexture): THREE.MeshStandardMaterial {
  if (!texture.userData.normalMap) attachGroundSurfaceMaps(texture);
  return new THREE.MeshStandardMaterial({
    map: texture,
    normalMap: texture.userData.normalMap as THREE.Texture,
    roughnessMap: texture.userData.roughnessMap as THREE.Texture,
    roughness: 1,
    metalness: 0,
  });
}

export function createSoccerBallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F2EDE2';
  ctx.fillRect(0, 0, w, h);

  // Classic pentagon-like dark patches
  const drawPatch = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };

  for (let row = 0; row < 3; row++) {
    const count = row === 1 ? 6 : 4;
    const y = row === 0 ? 48 : row === 1 ? 128 : 208;
    const offset = row === 1 ? 0 : 40;
    for (let i = 0; i < count; i++) {
      const x = offset + (i / count) * w;
      drawPatch(x, y, 22, row === 1 && i % 2 === 0 ? '#D95333' : '#1F1B18');
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(28, 12, 6, 0.58)');
  grad.addColorStop(0.55, 'rgba(28, 12, 6, 0.24)');
  grad.addColorStop(1, 'rgba(28, 12, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelSprite(text: string, bg: string, fg: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  drawLabelCanvas(canvas, text, bg, fg);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.48, 0.37, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function drawLabelCanvas(canvas: HTMLCanvasElement, text: string, bg: string, fg: string) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(22, 12, 212, 40, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
}

// Zero-GC in-place label updater — eliminates texture upload stutters during gameplay!
export function updateLabelSpriteInPlace(sprite: THREE.Sprite, text: string, bg: string, fg: string): void {
  const mat = sprite.material as THREE.SpriteMaterial;
  const tex = mat.map as THREE.CanvasTexture | null;
  if (!tex || !(tex.image instanceof HTMLCanvasElement)) return;
  drawLabelCanvas(tex.image, text, bg, fg);
  tex.needsUpdate = true;
}

export function createKidFaceTexture(skinHex: string, mood: 'happy' | 'focused' | 'keeper'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, size, size);

  // Warm forehead & lower-jaw natural shading
  const skinGrad = ctx.createRadialGradient(size * 0.5, size * 0.42, 24, size * 0.5, size * 0.5, size * 0.62);
  skinGrad.addColorStop(0, 'rgba(255, 232, 204, 0.22)');
  skinGrad.addColorStop(0.7, 'rgba(255, 232, 204, 0)');
  skinGrad.addColorStop(1, 'rgba(84, 42, 20, 0.24)');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle nose bridge highlight
  ctx.fillStyle = 'rgba(255, 236, 214, 0.2)';
  ctx.beginPath();
  ctx.ellipse(128, 134, 8, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle sun-kissed cheeks
  ctx.fillStyle = 'rgba(218, 92, 72, 0.26)';
  ctx.beginPath();
  ctx.ellipse(74, 148, 24, 15, 0, 0, Math.PI * 2);
  ctx.ellipse(182, 148, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows
  ctx.strokeStyle = '#241812';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'focused' || mood === 'keeper') {
    ctx.moveTo(64, 96);
    ctx.lineTo(106, 108);
    ctx.moveTo(192, 96);
    ctx.lineTo(150, 108);
  } else {
    ctx.moveTo(66, 98);
    ctx.quadraticCurveTo(86, 86, 106, 98);
    ctx.moveTo(150, 98);
    ctx.quadraticCurveTo(170, 86, 190, 98);
  }
  ctx.stroke();

  // Eyes (bright expressive arcade kid eyes)
  for (const ex of [88, 168]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ex, 124, 21, 23, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#201610';
    ctx.beginPath();
    ctx.ellipse(ex, 126, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + 4, 120, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute button nose
  ctx.fillStyle = 'rgba(128, 70, 42, 0.35)';
  ctx.beginPath();
  ctx.ellipse(128, 150, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.strokeStyle = '#3B1E16';
  ctx.lineWidth = 8;
  if (mood === 'happy') {
    ctx.fillStyle = '#99342D';
    ctx.beginPath();
    ctx.arc(128, 168, 28, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(108, 169, 40, 8);
  } else {
    ctx.beginPath();
    ctx.moveTo(106, 178);
    ctx.quadraticCurveTo(128, mood === 'keeper' ? 172 : 190, 150, 176);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Fine woven-fabric height detail used as a subtle bump map on jerseys and shorts. */
export function createFabricBumpTexture(pattern: 0 | 1 | 2 = 0): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = (x % 4 === 0 ? 26 : 0) + (y % 4 === 0 ? 18 : 0);
      const seam = pattern === 0 ? (x % 24 < 2 ? -16 : 0) : pattern === 1 ? (y % 16 < 2 ? -14 : 0) : ((x + y) % 14 < 2 ? -12 : 0);
      const value = Math.max(0, Math.min(255, 128 + warp + seam));
      const index = (y * size + x) * 4;
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.5, 1.5);
  return texture;
}

export function createFabricTexture(baseHex: string, pattern: 0 | 1 | 2 = 0): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(baseHex);

  const img = ctx.createImageData(size, size);
  const d = img.data;
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);

  // Deterministic woven fabric inspired by TARKAM SORE CharacterMaterials.fabric
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = 0.92 + (x % 4 === 0 ? 0.045 : 0) + (y % 4 === 0 ? 0.032 : 0);
      let stripe = 1.0;
      if (pattern === 0) stripe = x % 24 < 3 ? 0.84 : 1.0;
      else if (pattern === 1) stripe = y % 16 < 2 ? 0.9 : 1.0;
      else stripe = (x + y) % 14 < 2 ? 0.92 : 1.0;
      const s = weave * stripe;
      const idx = (y * size + x) * 4;
      d[idx] = Math.min(255, Math.round(br * s));
      d[idx + 1] = Math.min(255, Math.round(bg * s));
      d[idx + 2] = Math.min(255, Math.round(bb * s));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return tex;
}

function overlayFabricWeave(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.025)';
    ctx.fillRect(x, 0, 1, h);
  }
  // Subtle athletic sweat/fold shading around waist & shoulders
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function createJerseyBackTexture(
  baseHex: string,
  stripeHex: string,
  numHex: string,
  numberText: string,
  kidName: string
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven pinstripes + athletic side accent
  ctx.fillStyle = stripeHex;
  ctx.globalAlpha = 0.14;
  for (let px = 36; px < w - 36; px += 32) {
    ctx.fillRect(px, 0, 6, h);
  }
  ctx.globalAlpha = 0.24;
  ctx.fillRect(0, 0, 26, h);
  ctx.fillRect(w - 26, 0, 26, h);
  ctx.globalAlpha = 1;

  // Collar band
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, w, 18);

  // Fabric weave grain & waist fold shadow
  overlayFabricWeave(ctx, w, h);

  // Kid nickname on back
  ctx.fillStyle = numHex;
  ctx.font = '700 30px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kidName.toUpperCase(), w / 2, 54);

  // Bold jersey number
  ctx.font = '700 132px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.fillText(numberText, w / 2 + 4, 158 + 4);
  ctx.fillStyle = numHex;
  ctx.fillText(numberText, w / 2, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createJerseyFrontTexture(
  baseHex: string,
  stripeHex: string,
  crestHex: string,
  shortCode: string
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical jersey pinstripes
  ctx.fillStyle = stripeHex;
  ctx.globalAlpha = 0.12;
  for (let px = 20; px < w; px += 28) {
    ctx.fillRect(px, 0, 5, h);
  }
  ctx.globalAlpha = 1;

  // Diagonal chest sash (classic tarkam team kit)
  ctx.fillStyle = stripeHex;
  ctx.beginPath();
  ctx.moveTo(0, 65);
  ctx.lineTo(w, 128);
  ctx.lineTo(w, 178);
  ctx.lineTo(0, 115);
  ctx.closePath();
  ctx.fill();

  // Fabric weave grain & fold shadow
  overlayFabricWeave(ctx, w, h);

  // Collar trim
  ctx.fillStyle = crestHex;
  ctx.beginPath();
  ctx.arc(w / 2, 0, 52, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#3B2316';
  ctx.beginPath();
  ctx.arc(w / 2, 0, 34, 0, Math.PI);
  ctx.fill();

  // Left chest village shield crest with trim
  ctx.fillStyle = crestHex;
  ctx.beginPath();
  ctx.roundRect(166, 52, 44, 48, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Short code text inside chest band
  ctx.fillStyle = '#181412';
  ctx.font = '700 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortCode, w / 2, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCrossedGrassBladeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  // 5 arched, 2-segment tapered blades fanning outward naturally per tuft.
  // Renders as genuine swaying grass blades both up close and from broadcast view!
  const blades = [
    { angle: 0.0, tilt: 0.30, width: 0.22, height: 1.04 },
    { angle: 1.26, tilt: 0.36, width: 0.20, height: 0.88 },
    { angle: 2.52, tilt: 0.26, width: 0.23, height: 0.96 },
    { angle: 3.78, tilt: 0.38, width: 0.19, height: 0.82 },
    { angle: 5.04, tilt: 0.28, width: 0.21, height: 0.92 },
  ];
  for (const b of blades) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const dirX = -sin;
    const dirZ = cos;
    const hw0 = b.width * 0.5;
    const hw1 = b.width * 0.26;
    const midH = b.height * 0.52;
    const midLean = b.tilt * b.height * 0.34;
    const tipLean = b.tilt * b.height * 0.95;

    // Root vertices
    const rx0 = -cos * hw0;
    const rz0 = -sin * hw0;
    const rx1 = cos * hw0;
    const rz1 = sin * hw0;
    // Mid vertices (arch outward slightly)
    const mx0 = dirX * midLean - cos * hw1;
    const mz0 = dirZ * midLean - sin * hw1;
    const mx1 = dirX * midLean + cos * hw1;
    const mz1 = dirZ * midLean + sin * hw1;
    // Tip vertex
    const tx = dirX * tipLean;
    const tz = dirZ * tipLean;

    // Lower quad (2 triangles)
    positions.push(
      rx0, 0, rz0, rx1, 0, rz1, mx1, midH, mz1,
      rx0, 0, rz0, mx1, midH, mz1, mx0, midH, mz0
    );
    // Upper tapered tip triangle
    positions.push(mx0, midH, mz0, mx1, midH, mz1, tx, b.height, tz);

    // Earthy dark green root -> vivid mid-blade -> sunlit golden-green tip
    const rootC = [0.20, 0.30, 0.10];
    const midC = [0.42, 0.58, 0.20];
    const tipC = [0.68, 0.82, 0.32];
    colors.push(
      ...rootC, ...rootC, ...midC,
      ...rootC, ...midC, ...midC,
      ...midC, ...midC, ...tipC
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates authentic 3D village grass tufts using ONLY 2 InstancedMesh draw calls
 * (Android 60 FPS safe): sparse clusters on red-earth corners/fringes plus dense
 * varied-height grass wrapping outside the playable lines.
 */
export function createVillageGrassTufts(
  pitchHalfL: number,
  pitchHalfW: number
): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const bladeGeo = buildCrossedGrassBladeGeometry();
  const bladeMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const rand = seededRand(8813);
  const palette = [0x6f9436, 0x567a29, 0x829f42, 0x4b6a24, 0x9aa44a];

  // 1) Sparse low tufts ON the pitch (edges, corners & irregular patches — clear of center & goal mouths!)
  const innerMatrices: THREE.Matrix4[] = [];
  const innerColors: THREE.Color[] = [];
  const patchSeeds: Array<[number, number, number]> = [
    [-pitchHalfL + 5.5, -pitchHalfW + 3.2, 4.8],
    [pitchHalfL - 5.5, -pitchHalfW + 3.2, 4.8],
    [-pitchHalfL + 5.5, pitchHalfW - 3.2, 4.8],
    [pitchHalfL - 5.5, pitchHalfW - 3.2, 4.8],
    [-pitchHalfL * 0.48, -pitchHalfW + 2.4, 5.2],
    [pitchHalfL * 0.48, -pitchHalfW + 2.4, 5.2],
    [-pitchHalfL * 0.42, pitchHalfW - 2.3, 5.2],
    [pitchHalfL * 0.42, pitchHalfW - 2.3, 5.2],
    [-pitchHalfL * 0.22, -pitchHalfW + 5.4, 3.4],
    [pitchHalfL * 0.26, pitchHalfW - 5.6, 3.4],
    [-pitchHalfL + 11.5, -pitchHalfW + 6.5, 2.8],
    [pitchHalfL - 11.5, pitchHalfW - 6.5, 2.8],
  ];
  for (const [cx, cz, rad] of patchSeeds) {
    const count = 14 + Math.floor(rand() * 10);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * rad;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (Math.abs(x) > pitchHalfL - 0.65 || Math.abs(z) > pitchHalfW - 0.65) continue;
      // Keep chalk center circle & penalty spots unobstructed
      if (Math.hypot(x, z) < 7.5) continue;
      if (Math.abs(x) > pitchHalfL - 11.5 && Math.abs(z) < 9.8) continue;
      dummy.position.set(x, 0.0, z);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      const sx = 0.72 + rand() * 0.68;
      const sy = 0.09 + rand() * 0.11;
      dummy.scale.set(sx, sy, sx);
      dummy.updateMatrix();
      innerMatrices.push(dummy.matrix.clone());
      tint.setHex(palette[Math.floor(rand() * palette.length)]).offsetHSL(0, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.08);
      innerColors.push(tint.clone());
    }
  }

  // 2) Dense wild grass surrounding OUTSIDE the playable pitch
  const outerMatrices: THREE.Matrix4[] = [];
  const outerColors: THREE.Color[] = [];
  const outerCount = 620;
  for (let i = 0; i < outerCount; i++) {
    const side = Math.floor(rand() * 4);
    const band = 1.05 + Math.pow(rand(), 1.35) * 14.5;
    let x = 0;
    let z = 0;
    if (side === 0) {
      x = (rand() * 2 - 1) * (pitchHalfL + 13.5);
      z = -pitchHalfW - band;
    } else if (side === 1) {
      x = (rand() * 2 - 1) * (pitchHalfL + 13.5);
      z = pitchHalfW + band;
    } else if (side === 2) {
      x = -pitchHalfL - band;
      z = (rand() * 2 - 1) * (pitchHalfW + 10.5);
    } else {
      x = pitchHalfL + band;
      z = (rand() * 2 - 1) * (pitchHalfW + 10.5);
    }
    // Keep right behind the goal mouth low/sparse so the net stays crystal clear
    if (Math.abs(x) > pitchHalfL && Math.abs(x) < pitchHalfL + 3.8 && Math.abs(z) < 5.0) continue;

    dummy.position.set(x, -0.02, z);
    dummy.rotation.set((rand() - 0.5) * 0.16, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
    const distScale = Math.min(1, (band - 0.8) / 5.5);
    const sx = 0.85 + rand() * 0.95;
    const sy = 0.18 + distScale * (0.20 + rand() * 0.30);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    outerMatrices.push(dummy.matrix.clone());
    tint.setHex(palette[Math.floor(rand() * palette.length)]).offsetHSL(0, (rand() - 0.5) * 0.1, (rand() - 0.5) * 0.1);
    outerColors.push(tint.clone());
  }

  const buildMesh = (matrices: THREE.Matrix4[], cols: THREE.Color[]) => {
    const mesh = new THREE.InstancedMesh(bladeGeo, bladeMat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
      mesh.setColorAt(i, cols[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  };

  if (innerMatrices.length > 0) group.add(buildMesh(innerMatrices, innerColors));
  if (outerMatrices.length > 0) group.add(buildMesh(outerMatrices, outerColors));

  return {
    group,
    dispose: () => {
      bladeGeo.dispose();
      bladeMat.dispose();
    },
  };
}


