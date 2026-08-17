// assets.ts — page-relative asset loading via Vite globs (base: './'), so everything
// resolves from the served sub-path. PNGs → decoded Images; particle JSON → parsed
// systems; WAV URLs → decoded by the audio module.

const pngUrls = import.meta.glob("../assets/**/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const fxSystems = import.meta.glob("../assets/fx/*.json", { eager: true, import: "default" }) as Record<string, any>;
const wavUrls = import.meta.glob("../assets/audio/*.wav", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

function keyOf(path: string): string {
  return path.replace(/^\.\.\/assets\//, "").replace(/\.(png|json|wav)$/, "");
}

export const IMAGES: Record<string, HTMLImageElement> = {};
export const FX: Record<string, any> = {};
export const WAV_URLS: Record<string, string> = {};

for (const [p, sys] of Object.entries(fxSystems)) FX[keyOf(p).replace(/^fx\//, "")] = sys;
for (const [p, url] of Object.entries(wavUrls)) WAV_URLS[keyOf(p).replace(/^audio\//, "")] = url;

export async function loadImages(): Promise<void> {
  const entries = Object.entries(pngUrls);
  await Promise.all(entries.map(([p, url]) => new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => { IMAGES[keyOf(p)] = img; resolve(); };
    img.onerror = () => { resolve(); };
    img.src = url;
  })));
}

export function img(key: string): HTMLImageElement | undefined { return IMAGES[key]; }
