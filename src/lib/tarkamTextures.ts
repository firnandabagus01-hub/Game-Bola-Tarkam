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

  // Vivid broadcast-grade tropical kampung turf (richer contrast, crisper lawn stripes)
  ctx.fillStyle = '#3F7D2C';
  ctx.fillRect(0, 0, w, h);

  // Crisp PES-2013-style alternating sunlit mown grass bands (16 bands for grand pitch scale)
  const bands = 16;
  const bandW = w / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(136, 198, 66, 0.34)' : 'rgba(28, 76, 26, 0.25)';
    ctx.fillRect(i * bandW, 0, bandW, h);
    // Subtle sunlit mow seam highlight
    ctx.fillStyle = 'rgba(255, 248, 210, 0.08)';
    ctx.fillRect(i * bandW, 0, 2, h);
  }

  // Soft anime sun-wash gradient across the pitch (warm sunlit side -> cool emerald far side)
  const sunWash = ctx.createLinearGradient(0, 0, w, h);
  sunWash.addColorStop(0, 'rgba(255, 224, 138, 0.16)');
  sunWash.addColorStop(0.55, 'rgba(255, 240, 192, 0.05)');
  sunWash.addColorStop(1, 'rgba(24, 78, 56, 0.16)');
  ctx.fillStyle = sunWash;
  ctx.fillRect(0, 0, w, h);

  // Worn sandy/terracotta red-earth patches where kampung kids play hardest
  const drawPatch = (cx: number, cy: number, rx: number, ry: number, color: string, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, 'rgba(158,84,52,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Authentic tarkam worn dirt: center circle, both goal mouths, and wing footpaths (balanced for lush PES feel)
  drawPatch(w * 0.5, h * 0.5, 195, 142, '#B67244', 0.52);
  drawPatch(w * 0.5, h * 0.5, 108, 84, '#CC8B59', 0.42);
  drawPatch(w * 0.11, h * 0.5, 138, 175, '#B26C41', 0.62);
  drawPatch(w * 0.89, h * 0.5, 138, 175, '#B26C41', 0.62);
  drawPatch(w * 0.075, h * 0.5, 82, 118, '#CB8B5A', 0.58);
  drawPatch(w * 0.925, h * 0.5, 82, 118, '#CB8B5A', 0.58);
  drawPatch(w * 0.3, h * 0.48, 155, 92, '#A86E42', 0.28);
  drawPatch(w * 0.7, h * 0.52, 155, 92, '#A86E42', 0.28);

  // Natural patchy grass tufts & clover variation
  for (let i = 0; i < 1100; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 5 + rand() * 20;
    const pick = rand();
    ctx.fillStyle =
      pick < 0.44
        ? 'rgba(62, 104, 36, 0.26)'
        : pick < 0.8
          ? 'rgba(142, 176, 68, 0.21)'
          : 'rgba(164, 104, 62, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.45 + rand() * 0.55), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blades, dust grain & pebbles for micro-crispness
  for (let i = 0; i < 5200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const sz = 1 + rand() * 2.1;
    ctx.fillStyle =
      rand() < 0.48 ? 'rgba(42, 62, 24, 0.17)' : 'rgba(232, 212, 152, 0.16)';
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle diagonal foot-scuffed tracks connecting both penalty boxes
  ctx.strokeStyle = 'rgba(196, 134, 88, 0.14)';
  for (let i = 0; i < 8; i++) {
    ctx.lineWidth = 8 + rand() * 12;
    const y = 76 + rand() * (h - 152);
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.quadraticCurveTo(w * 0.5, y + (rand() - 0.5) * 46, w - 40, y + (rand() - 0.5) * 24);
    ctx.stroke();
  }

  // Crisp PES-style painted chalk lines (proportional to 84×54m pitch on 89×58.5m plane)
  const padX = 28;
  const padY = 24;
  const fw = w - padX * 2;
  const fh = h - padY * 2;

  ctx.strokeStyle = 'rgba(250, 248, 240, 0.94)';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer touchline rectangle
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

  ctx.fillStyle = 'rgba(244, 239, 228, 0.92)';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty boxes
  const penW = 148;
  const penH = 290;
  ctx.strokeRect(padX, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(w - padX - penW, h / 2 - penH / 2, penW, penH);

  // Penalty arcs & spots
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

  // Weather the chalk gently with dust speckles
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = 'rgba(158, 84, 52, 0.35)';
    ctx.fillRect(rand() * w, rand() * h, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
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
  return tex;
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

