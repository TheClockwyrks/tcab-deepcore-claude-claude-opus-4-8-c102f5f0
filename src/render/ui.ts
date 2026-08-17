// ui.ts — small canvas UI primitives shared by the renderer.
import { PAL } from "../sim/constants";

export interface Region { x: number; y: number; w: number; h: number; action: string; }

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title?: string) {
  ctx.fillStyle = "rgba(5,7,10,0.5)";
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = PAL.panel; ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = "#2c343e"; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  if (title) {
    ctx.fillStyle = PAL.text; ctx.font = "bold 24px monospace"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText(title, x + 24, y + 40);
    ctx.strokeStyle = "#2c343e"; ctx.beginPath(); ctx.moveTo(x + 24, y + 54); ctx.lineTo(x + w - 24, y + 54); ctx.stroke();
  }
}

export function button(ctx: CanvasRenderingContext2D, regions: Region[], x: number, y: number, w: number, h: number, label: string, action: string, opts: { enabled?: boolean; hot?: boolean; color?: string } = {}) {
  const enabled = opts.enabled !== false;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = enabled ? (opts.hot ? "#243040" : "#1b232c") : "#161b21";
  ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = opts.hot ? (opts.color || PAL.hull) : "#2c343e"; roundRect(ctx, x, y, w, h, 6); ctx.stroke();
  ctx.fillStyle = enabled ? (opts.color || PAL.text) : PAL.text3;
  ctx.font = "16px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  if (enabled) regions.push({ x, y, w, h, action });
}

export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color = PAL.text, size = 16, align: CanvasTextAlign = "left", bold = false) {
  ctx.fillStyle = color; ctx.font = `${bold ? "bold " : ""}${size}px monospace`; ctx.textAlign = align; ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
  ctx.textAlign = "left";
}

export function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frac: number, color: string, bg = "#0a0d12") {
  ctx.fillStyle = bg; roundRect(ctx, x, y, w, h, 3); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, x, y, Math.max(0, Math.min(1, frac)) * w, h, 3); ctx.fill();
  ctx.strokeStyle = "#2c343e"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 3); ctx.stroke();
}
