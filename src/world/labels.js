import * as THREE from 'three';

export const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC","Heiti TC",system-ui,sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 浮動建築標籤：以 Canvas 繪製的 Sprite，可隨進度更新狀態文字
export function makeLabel(opts) {
  let cur = { text: '', sub: '', color: '#2f80ed', height: 2.4, pointer: true, ...opts };
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const material = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 10;

  function draw() {
    const k = 2;
    const fs = 40 * k, sfs = 26 * k, padX = 26 * k, H = 74 * k, ptr = cur.pointer ? 16 * k : 0;
    ctx.font = `bold ${fs}px ${FONT}`;
    const tw = ctx.measureText(cur.text).width;
    let sw = 0;
    if (cur.sub) {
      ctx.font = `bold ${sfs}px ${FONT}`;
      sw = ctx.measureText(cur.sub).width + 30 * k;
    }
    const W = Math.ceil(tw + (sw ? sw + 16 * k : 0) + padX * 2);
    canvas.width = W + 8 * k;
    canvas.height = H + ptr + 8 * k;
    const ox = 4 * k, oy = 4 * k;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, ox + 3 * k, oy + 5 * k, W, H, 22 * k);
    ctx.fill();

    ctx.fillStyle = cur.color;
    roundRect(ctx, ox, oy, W, H, 22 * k);
    ctx.fill();
    if (ptr) {
      ctx.beginPath();
      ctx.moveTo(ox + W / 2 - 14 * k, oy + H - 1);
      ctx.lineTo(ox + W / 2 + 14 * k, oy + H - 1);
      ctx.lineTo(ox + W / 2, oy + H + ptr);
      ctx.closePath();
      ctx.fill();
    }
    ctx.lineWidth = 4 * k;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    roundRect(ctx, ox, oy, W, H, 22 * k);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${fs}px ${FONT}`;
    ctx.fillText(cur.text, ox + padX, oy + H / 2 + 2 * k);

    if (cur.sub) {
      const px = ox + padX + tw + 16 * k, ph = 46 * k, py = oy + (H - ph) / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      roundRect(ctx, px, py, sw, ph, ph / 2);
      ctx.fill();
      ctx.fillStyle = cur.color;
      ctx.font = `bold ${sfs}px ${FONT}`;
      ctx.fillText(cur.sub, px + 15 * k, py + ph / 2 + 2 * k);
    }

    // 尺寸改變時需重建貼圖
    if (material.map) material.map.dispose();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    material.map = tex;
    material.needsUpdate = true;
    sprite.scale.set((cur.height * canvas.width) / canvas.height, cur.height, 1);
  }

  draw();
  return {
    sprite,
    update(o) {
      const next = { ...cur, ...o };
      if (next.text === cur.text && next.sub === cur.sub && next.color === cur.color) return;
      cur = next;
      draw();
    },
  };
}
