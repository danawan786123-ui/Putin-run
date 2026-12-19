import * as THREE from 'three';
import { HERO_PORTRAIT_URL } from './types';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 512);
  // Crisp snowy blue-gray winter avenue asphalt
  ctx.fillStyle = '#334a66';
  ctx.fillRect(0, 0, 512, 512);

  // Soft snow patches & tire sheen
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 4;
    ctx.fillStyle =
      Math.random() > 0.45
        ? 'rgba(218, 236, 255, 0.24)'
        : 'rgba(30, 48, 72, 0.28)';
    ctx.fillRect(x, y, r, r * 1.4);
  }

  // Frosted edges
  const leftGrad = ctx.createLinearGradient(0, 0, 68, 0);
  leftGrad.addColorStop(0, 'rgba(240, 248, 255, 0.92)');
  leftGrad.addColorStop(1, 'rgba(240, 248, 255, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 68, 512);

  const rightGrad = ctx.createLinearGradient(512, 0, 444, 0);
  rightGrad.addColorStop(0, 'rgba(240, 248, 255, 0.92)');
  rightGrad.addColorStop(1, 'rgba(240, 248, 255, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(444, 0, 68, 512);

  // Crisp lane divider dashes (3 equal lanes)
  ctx.fillStyle = 'rgba(255, 244, 196, 0.9)';
  const d1 = Math.round(512 / 3);
  const d2 = Math.round((512 * 2) / 3);
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(d1 - 5, y, 10, 52);
    ctx.fillRect(d2 - 5, y, 10, 52);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createSnowGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#e7f2ff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 2 + Math.random() * 8;
    ctx.fillStyle =
      Math.random() > 0.5
        ? 'rgba(255, 255, 255, 0.65)'
        : 'rgba(186, 214, 245, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createFacadeTexture(
  baseColor: string,
  trimColor: string,
  windowLitColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle horizontal brick/plaster bands
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 256, 4);
  }

  // Ground floor awning stripe
  ctx.fillStyle = trimColor;
  ctx.fillRect(0, 416, 256, 96);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? '#ffffff' : '#d94848';
    ctx.fillRect(x, 404, 32, 22);
  }
  // Shop windows
  ctx.fillStyle = windowLitColor;
  ctx.fillRect(24, 442, 84, 52);
  ctx.fillRect(148, 442, 84, 52);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 442, 84, 52);
  ctx.strokeRect(148, 442, 84, 52);

  // Upper floor cartoon arched windows with snow sills
  const cols = [26, 102, 178];
  const rows = [48, 160, 272];
  for (const ry of rows) {
    for (const cx of cols) {
      const lit = Math.random() > 0.25;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 5, ry - 5, 62, 82);
      ctx.fillStyle = lit ? windowLitColor : '#415c7a';
      ctx.fillRect(cx, ry, 52, 72);
      // Mullion cross
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx + 24, ry, 4, 72);
      ctx.fillRect(cx, ry + 34, 52, 4);
      // Snow cap on sill
      ctx.fillStyle = '#eef6ff';
      ctx.fillRect(cx - 8, ry + 70, 68, 11);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createJudoMatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 128);
  // Blue border stripes + yellow jump chevrons
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillRect(0, 102, 256, 26);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲ JUMP ▲', 128, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createPuckLabelTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#182130';
  ctx.beginPath();
  ctx.arc(128, 128, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SLIDE', 128, 118);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▼ ▼ ▼', 128, 162);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTeaLabelTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 96);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POWER TEA', 128, 36);
  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('0% VODKA', 128, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(8, 22, 46, 0.55)');
  grad.addColorStop(0.55, 'rgba(8, 22, 46, 0.25)');
  grad.addColorStop(1, 'rgba(8, 22, 46, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.55, 'rgba(232, 246, 255, 0.85)');
  grad.addColorStop(1, 'rgba(232, 246, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Loads the untouched hero portrait image and masks ONLY the outer pure-white
 * background (via edge flood-fill) onto a <= 512px canvas so the face pixels,
 * expression, and colors stay 100% unaltered.
 */
export function loadHeroFaceTexture(): Promise<{
  texture: THREE.CanvasTexture;
  image: HTMLImageElement;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Crop strictly to the head portion so zero suit collar/shoulders appear on the face plane
      const sx = Math.round(img.width * 0.19);
      const sy = Math.round(img.height * 0.012);
      const sw = Math.round(img.width * 0.62);
      const sh = Math.round(img.height * 0.48);

      const outSize = 512;
      const [c, ctx] = createCanvas(outSize, outSize);
      ctx.clearRect(0, 0, outSize, outSize);

      // Fit head cleanly preserving aspect ratio
      const scale = Math.min(outSize / sw, outSize / sh) * 0.96;
      const dw = Math.round(sw * scale);
      const dh = Math.round(sh * scale);
      const dx = Math.round((outSize - dw) / 2);
      const dy = Math.round((outSize - dh) / 2);
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);

      // Gentle outer white-background flood-fill so ONLY background becomes transparent
      const imageData = ctx.getImageData(0, 0, outSize, outSize);
      const data = imageData.data;
      const visited = new Uint8Array(outSize * outSize);
      const queue = new Int32Array(outSize * outSize);
      let head = 0;
      let tail = 0;

      const isBg = (idx: number): boolean => {
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const a = data[p + 3];
        if (a < 10) return true;
        return r > 232 && g > 232 && b > 232;
      };

      const push = (x: number, y: number) => {
        if (x < 0 || x >= outSize || y < 0 || y >= outSize) return;
        const i = y * outSize + x;
        if (visited[i]) return;
        if (!isBg(i)) return;
        visited[i] = 1;
        queue[tail++] = i;
      };

      for (let x = 0; x < outSize; x++) {
        push(x, 0);
        push(x, outSize - 1);
      }
      for (let y = 0; y < outSize; y++) {
        push(0, y);
        push(outSize - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        data[idx * 4 + 3] = 0;
        const x = idx % outSize;
        const y = (idx - x) / outSize;
        push(x - 1, y);
        push(x + 1, y);
        push(x, y - 1);
        push(x, y + 1);
      }

      // Soften 1px fringe around removed border without touching interior face pixels
      for (let y = 1; y < outSize - 1; y++) {
        for (let x = 1; x < outSize - 1; x++) {
          const idx = y * outSize + x;
          if (visited[idx]) continue;
          const p = idx * 4;
          const nearBg =
            visited[idx - 1] ||
            visited[idx + 1] ||
            visited[idx - outSize] ||
            visited[idx + outSize];
          if (nearBg && data[p] > 210 && data[p + 1] > 210 && data[p + 2] > 210) {
            data[p + 3] = 110;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);

      // Trim any tiny residual collar pixels strictly below the chin curve
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(outSize * 0.5, outSize * 0.47, outSize * 0.49, outSize * 0.465, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      const texture = new THREE.CanvasTexture(c);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
      resolve({ texture, image: img });
    };
    img.onerror = () => reject(new Error('Failed to load hero portrait'));
    img.src = HERO_PORTRAIT_URL;
  });
}

/** Downscales any image texture over 1024px for mobile WebGL friendliness. */
export function capTextureResolution(tex: THREE.Texture, maxSize = 1024): void {
  const img = tex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img || !('width' in img) || !('height' in img)) return;
  const w = img.width;
  const h = img.height;
  if (!w || !h || (w <= maxSize && h <= maxSize)) return;
  const scale = maxSize / Math.max(w, h);
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const [c, ctx] = createCanvas(cw, ch);
  ctx.drawImage(img as CanvasImageSource, 0, 0, cw, ch);
  tex.image = c;
  tex.needsUpdate = true;
}
