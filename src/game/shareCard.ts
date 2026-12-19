import { getRankForScore, HERO_PORTRAIT_URL } from './types';

export interface ShareCardPayload {
  score: number;
  bestScore: number;
  sticks: number;
  streak: number;
  isDaily: boolean;
  dailyDate: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderScoreCardBlob(
  payload: ShareCardPayload,
): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rank = getRankForScore(payload.score);

  // Winter arcade sky gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b2545');
  bg.addColorStop(0.55, '#1d4f8a');
  bg.addColorStop(1, '#091930');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative snow bokeh
  for (let i = 0; i < 90; i++) {
    const x = ((i * 197) % W);
    const y = ((i * 311) % H);
    const r = 3 + (i % 7) * 2;
    ctx.fillStyle = `rgba(255,255,255,${0.08 + (i % 4) * 0.05})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Card frame
  drawRoundedRect(ctx, 64, 64, W - 128, H - 128, 48);
  ctx.fillStyle = 'rgba(11, 29, 54, 0.92)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#38bdf8';
  ctx.stroke();

  // Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = '900 92px system-ui, -apple-system, sans-serif';
  ctx.fillText('PUTIN RUN', W / 2, 198);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(
    payload.isDaily
      ? `DAILY SNOWSTORM · ${payload.dailyDate}`
      : 'ESCAPE THE SNOWSTORM',
    W / 2,
    254,
  );

  // Hero portrait medallion
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, 470, 170, 0, Math.PI * 2);
  ctx.fillStyle = '#eef6ff';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = rank.accent;
  ctx.stroke();
  ctx.clip();

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = HERO_PORTRAIT_URL;
    });
    const sw = img.width * 0.72;
    const sh = img.height * 0.56;
    ctx.drawImage(
      img,
      img.width * 0.14,
      img.height * 0.01,
      sw,
      sh,
      W / 2 - 170,
      305,
      340,
      340,
    );
  } catch {
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 96px system-ui, sans-serif';
    ctx.fillText('PR', W / 2, 505);
  }
  ctx.restore();

  // Rank title
  ctx.fillStyle = rank.accent;
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(rank.title.toUpperCase(), W / 2, 725);

  // Main Score
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('SCORE', W / 2, 795);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 132px ui-monospace, monospace';
  ctx.fillText(String(payload.score), W / 2, 932);

  // Stats strip
  const stats = [
    { label: 'BEST', value: String(payload.bestScore) },
    { label: 'STICKS', value: String(payload.sticks) },
    { label: 'STREAK', value: `${payload.streak}d` },
  ];
  const colW = (W - 220) / 3;
  stats.forEach((s, i) => {
    const cx = 110 + colW * i + colW / 2;
    drawRoundedRect(ctx, cx - 120, 995, 240, 128, 26);
    ctx.fillStyle = 'rgba(30, 64, 108, 0.72)';
    ctx.fill();
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(s.label, cx, 1044);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 44px ui-monospace, monospace';
    ctx.fillText(s.value, cx, 1098);
  });

  // Viral callout
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 48px system-ui, sans-serif';
  ctx.fillText('Beat my score!', W / 2, 1218);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareScoreCard(
  payload: ShareCardPayload,
): Promise<'shared' | 'downloaded' | 'copied'> {
  const rank = getRankForScore(payload.score);
  const text = `I scored ${payload.score} (${rank.title}) in PUTIN RUN: Escape the Snowstorm! Beat my score!`;
  const blob = await renderScoreCardBlob(payload);

  if (blob && typeof navigator !== 'undefined' && navigator.share) {
    const file = new File([blob], 'putin-run-score.png', { type: 'image/png' });
    const canFiles =
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] });
    try {
      if (canFiles) {
        await navigator.share({
          title: 'PUTIN RUN: Escape the Snowstorm',
          text,
          files: [file],
        });
      } else {
        await navigator.share({
          title: 'PUTIN RUN: Escape the Snowstorm',
          text,
          url: window.location.href,
        });
      }
      return 'shared';
    } catch {
      // User dismissed or share rejected -> fall through to download/copy
    }
  }

  if (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `putin-run-${payload.score}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    return 'downloaded';
  }

  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    // ignore
  }
  return 'copied';
}
