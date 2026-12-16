import { BMFONT_NAME, ICON_NAMES, IconName } from './spec';

export interface BMFontGlyph {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  xo: number;
  yo: number;
  xa: number;
}

export interface BMFontData {
  lineHeight: number;
  scaleW: number;
  scaleH: number;
  atlas: HTMLImageElement;
  chars: Map<number, BMFontGlyph>;
}

export interface NixieAssetBundle {
  garmin: Record<string, HTMLImageElement>;
  bmfont: BMFontData;
  drawablesXml: string;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
  imageCache.set(url, promise);
  return promise;
}

export function getGarminBitmapKeys(): string[] {
  const keys: string[] = [
    'dial_bg_l',
    'shell_back_l',
    'shell_front_l',
    'colon_shell_l',
    'wire_stack_l',
  ];
  for (let d = 0; d < 10; d++) {
    keys.push(`digit_${d}_l`, `glow_${d}_l`);
  }
  keys.push('colon_l', 'glow_colon_l');
  for (let d = 0; d < 10; d++) {
    keys.push(`aod_digit_${d}`);
  }
  for (const name of ICON_NAMES) {
    keys.push(`icon_${name}`, `icon_${name}_sm`, `icon_${name}_aod`);
  }
  return keys;
}

function parseBMFont(fntText: string, atlas: HTMLImageElement): BMFontData {
  const lineHeight = Number(fntText.match(/lineHeight=(\d+)/)?.[1] ?? 26);
  const scaleW = Number(fntText.match(/scaleW=(\d+)/)?.[1] ?? atlas.naturalWidth);
  const scaleH = Number(fntText.match(/scaleH=(\d+)/)?.[1] ?? atlas.naturalHeight);
  const chars = new Map<number, BMFontGlyph>();
  const regex =
    /char id=(\d+)\s+x=(\d+)\s+y=(\d+)\s+width=(\d+)\s+height=(\d+)\s+xoffset=(-?\d+)\s+yoffset=(-?\d+)\s+xadvance=(\d+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(fntText)) !== null) {
    const [, id, x, y, w, h, xo, yo, xa] = match;
    chars.set(Number(id), {
      id: Number(id),
      x: Number(x),
      y: Number(y),
      w: Number(w),
      h: Number(h),
      xo: Number(xo),
      yo: Number(yo),
      xa: Number(xa),
    });
  }
  return { lineHeight, scaleW, scaleH, atlas, chars };
}

const ASSET_REV = 'v17sapphiredial';
let bundlePromise: Promise<NixieAssetBundle> | null = null;

export function loadNixieAssets(): Promise<NixieAssetBundle> {
  if (bundlePromise) return bundlePromise;

  bundlePromise = (async () => {
    const garminKeys = getGarminBitmapKeys();

    const [garminEntries, fntText, fntAtlas, drawablesXml] = await Promise.all([
      Promise.all(
        garminKeys.map(async (key) => {
          const img = await loadImage(`/nixie/garmin/drawables/${key}.png?v=${ASSET_REV}`);
          return [key, img] as const;
        })
      ),
      fetch(`/nixie/garmin/fonts/${BMFONT_NAME}.fnt?v=${ASSET_REV}`).then((r) => r.text()),
      loadImage(`/nixie/garmin/fonts/${BMFONT_NAME}.png?v=${ASSET_REV}`),
      fetch(`/nixie/garmin/drawables/drawables.xml?v=${ASSET_REV}`).then((r) => r.text()),
    ]);

    return {
      garmin: Object.fromEntries(garminEntries),
      bmfont: parseBMFont(fntText, fntAtlas),
      drawablesXml,
    };
  })();

  return bundlePromise;
}

export function getGarminIcon(bundle: NixieAssetBundle, icon: IconName): HTMLImageElement | undefined {
  return bundle.garmin[`icon_${icon}`];
}

export function getGarminHeaderIcon(bundle: NixieAssetBundle, icon: IconName): HTMLImageElement | undefined {
  return bundle.garmin[`icon_${icon}_sm`] ?? bundle.garmin[`icon_${icon}`];
}

export function getGarminAodIcon(bundle: NixieAssetBundle, icon: IconName): HTMLImageElement | undefined {
  return bundle.garmin[`icon_${icon}_aod`] ?? bundle.garmin[`icon_${icon}`];
}
