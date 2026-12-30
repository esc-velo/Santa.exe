import type { CutShape } from './giftDesign';

function shapePath(ctx: CanvasRenderingContext2D, cut: CutShape, x: number, y: number, s: number) {
  ctx.beginPath();
  if (cut === 'circle') ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
  else if (cut === 'arch') {
    ctx.moveTo(x, y + s);
    ctx.lineTo(x, y + s * 0.42);
    ctx.arc(x + s / 2, y + s * 0.42, s / 2, Math.PI, 0);
    ctx.lineTo(x + s, y + s);
    ctx.closePath();
  } else if (cut === 'heart') {
    const k = s / 100;
    ctx.moveTo(x + 50 * k, y + 88 * k);
    ctx.bezierCurveTo(x + 8 * k, y + 60 * k, x + 2 * k, y + 28 * k, x + 24 * k, y + 16 * k);
    ctx.bezierCurveTo(x + 40 * k, y + 6 * k, x + 50 * k, y + 18 * k, x + 50 * k, y + 30 * k);
    ctx.bezierCurveTo(x + 50 * k, y + 18 * k, x + 60 * k, y + 6 * k, x + 76 * k, y + 16 * k);
    ctx.bezierCurveTo(x + 98 * k, y + 28 * k, x + 92 * k, y + 60 * k, x + 50 * k, y + 88 * k);
  } else if (cut === 'stamp') {
    const n = 16, r = s / 2, cx = x + r, cy = y + r;
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r : r * 0.86;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  } else ctx.rect(x, y, s, s);
}

export function cutoutPng(file: Blob, cut: CutShape): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = 420, pad = 26;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = s + pad * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); reject(new Error('Could not cut this picture.')); return; }
      ctx.fillStyle = '#fff';
      shapePath(ctx, cut, pad - 12, pad - 12, s + 24);
      ctx.fill();
      ctx.save();
      shapePath(ctx, cut, pad, pad, s);
      ctx.clip();
      const scale = Math.max(s / img.width, s / img.height);
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, pad + (s - w) / 2, pad + (s - h) / 2, w, h);
      ctx.restore();
      canvas.toBlob(blob => {
        URL.revokeObjectURL(url);
        if (blob) resolve(blob); else reject(new Error('Could not cut this picture.'));
      }, 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this picture.')); };
    img.src = url;
  });
}
