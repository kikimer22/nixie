import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const FONT_FILE = path.join(ROOT, 'assets/fonts/Exo2-Medium.ttf');
const FONT_FACE = 'Exo2Medium';
const PANGO_FONT = 'Exo 2 Medium 17';
const BMFONT_SIZE = 22;
const SCALE_W = 256;
const SCALE_H = 512;
const PAD = 2;

const CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' +
  '0123456789%°+-.: /' +
  'АБВГҐДЕЁЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ' +
  'абвгґдеёєжзиіїйклмнопрстуфхцчшщъыьэюя' +
  'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞß' +
  'àáâãäåæçèéêëìíîïðñòóôõöøùúûüýþ' +
  'ĄĆĘŁŃŚŹŻąćęłńśźżČĎĚŇŘŠŤŮŽčďěňřšťůž';

const AOD_ORBIT = [
  [0, 0],
  [5, 7],
  [-2, -8],
  [-8, 3],
];

const BURN_IN_STRINGS = [
  '88888',
  '100%',
  '12450',
  '8520',
  'THU 19',
  'ЧТ 19',
  'WED 07 OCT',
  '19°C',
  '-12°C',
  '66°F',
];

function escapePango(ch) {
  if (ch === '&') return '&amp;';
  if (ch === '<') return '&lt;';
  if (ch === '>') return '&gt;';
  if (ch === '"') return '&quot;';
  if (ch === "'") return '&apos;';
  return ch;
}

async function renderMarkup(markup) {
  const { data, info } = await sharp({
    text: {
      text: markup,
      fontfile: FONT_FILE,
      font: PANGO_FONT,
      dpi: 96,
      rgba: true,
    },
  })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function channelBounds(data, width, height, chIdx, threshold = 8) {
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const a = data[idx + 3];
      const v = data[idx + chIdx];
      const cov = Math.round((v * a) / 255);
      if (cov >= threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX >= minX ? { minX, maxX, minY, maxY } : null;
}

function measureHAdvance(ref) {
  const red = channelBounds(ref.data, ref.width, ref.height, 0, 16);
  const blue = channelBounds(ref.data, ref.width, ref.height, 2, 16);
  if (!red || !blue) throw new Error('Failed to measure sentinel HH');
  return {
    hAdvance: blue.minX - red.minX,
    hLeftBearing: red.minX,
    hCapTop: red.minY,
    hBaseline: red.maxY + 1,
    hCapHeight: red.maxY - red.minY + 1,
  };
}

async function extractGlyph(ch, hRef) {
  const markup =
    `<span foreground="#FF0000">H</span>` +
    `<span foreground="#00FF00">${escapePango(ch)}</span>` +
    `<span foreground="#0000FF">H</span>`;
  const img = await renderMarkup(markup);
  const red = channelBounds(img.data, img.width, img.height, 0, 16);
  const blue = channelBounds(img.data, img.width, img.height, 2, 16);
  if (!red || !blue) throw new Error(`Sentinel missing for char "${ch}"`);

  const originX = red.minX + hRef.hAdvance;
  const xadvance = Math.max(1, blue.minX - originX);
  const baselineY = red.maxY + 1;

  if (ch === ' ') {
    return {
      ch,
      id: ch.charCodeAt(0),
      w: 0,
      h: 0,
      xo: 0,
      yoRelBase: 0,
      xa: Math.max(5, xadvance),
      pixels: null,
    };
  }

  const green = channelBounds(img.data, img.width, img.height, 1, 6);
  if (!green) {
    return {
      ch,
      id: ch.charCodeAt(0),
      w: 0,
      h: 0,
      xo: 0,
      yoRelBase: 0,
      xa: xadvance,
      pixels: null,
    };
  }

  const w = green.maxX - green.minX + 1;
  const h = green.maxY - green.minY + 1;
  const pixels = new Uint8Array(w * h);
  for (let gy = 0; gy < h; gy++) {
    for (let gx = 0; gx < w; gx++) {
      const sx = green.minX + gx;
      const sy = green.minY + gy;
      const idx = (sy * img.width + sx) * 4;
      const g = img.data[idx + 1];
      const a = img.data[idx + 3];
      // Clean AA coverage with gentle floor cutoff to prevent 1-2/255 haze in AOD burn-in
      let cov = Math.round((g * a) / 255);
      if (cov < 10) cov = 0;
      else if (cov > 246) cov = 255;
      pixels[gy * w + gx] = cov;
    }
  }

  return {
    ch,
    id: ch.charCodeAt(0),
    w,
    h,
    xo: green.minX - originX,
    yoRelBase: green.minY - baselineY,
    xa: xadvance,
    pixels,
  };
}

function verifyBurnIn(glyphMap, lineHeight) {
  const results = [];
  for (const text of BURN_IN_STRINGS) {
    let totalW = 0;
    for (const ch of text) {
      const g = glyphMap.get(ch.charCodeAt(0));
      if (g) totalW += g.xa;
    }
    const W = Math.max(20, totalW + 8);
    const H = Math.max(28, lineHeight + 4);
    const mask = new Uint8Array(W * H);
    let curX = 4;
    for (const ch of text) {
      const g = glyphMap.get(ch.charCodeAt(0));
      if (!g) continue;
      if (g.pixels) {
        for (let py = 0; py < g.h; py++) {
          for (let px = 0; px < g.w; px++) {
            const cov = g.pixels[py * g.w + px];
            if (cov > 0) {
              const dx = curX + g.xo + px;
              const dy = 2 + g.yo + py;
              if (dx >= 0 && dx < W && dy >= 0 && dy < H) {
                mask[dy * W + dx] = 1;
              }
            }
          }
        }
      }
      curX += g.xa;
    }

    const pad = 20;
    const GW = W + pad * 2;
    const GH = H + pad * 2;
    const frames = AOD_ORBIT.map(([ox, oy]) => {
      const f = new Uint8Array(GW * GH);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (mask[y * W + x]) {
            f[(y + pad + oy) * GW + (x + pad + ox)] = 1;
          }
        }
      }
      return f;
    });

    let violations = 0;
    let maxRun = 0;
    for (let i = 0; i < GW * GH; i++) {
      let lit = 0;
      for (let p = 0; p < frames.length; p++) lit += frames[p][i];
      if (lit === frames.length) {
        violations++;
        maxRun = Math.max(maxRun, 60);
      } else {
        let cur = 0;
        let best = 0;
        for (let t = 0; t < frames.length * 2; t++) {
          if (frames[t % frames.length][i]) {
            cur++;
            if (cur > best) best = cur;
          } else {
            cur = 0;
          }
        }
        if (best > maxRun) maxRun = best;
        if (best > 3) violations++;
      }
    }
    results.push({ text, violations, maxRun });
  }
  return results;
}

async function main() {
  const uniqueChars = [...new Set([...CHARS])];
  const hhImg = await renderMarkup(
    '<span foreground="#FF0000">H</span><span foreground="#0000FF">H</span>'
  );
  const hRef = measureHAdvance(hhImg);

  const glyphs = [];
  for (const ch of uniqueChars) {
    glyphs.push(await extractGlyph(ch, hRef));
  }

  // Optical bearings & spacing: crisp horological rhythm on 454x454 AMOLED
  const tabAdv = 14;
  for (const g of glyphs) {
    if (g.id === 32) {
      g.xa = 6;
      continue;
    }
    if (!g.pixels) continue;
    if (g.id === 49) {
      g.xo = 1;
      g.xa = g.w + 3;
      continue;
    }
    if (g.id >= 48 && g.id <= 57) {
      const adv = Math.max(tabAdv, g.w + 1);
      g.xo = Math.floor((adv - g.w) / 2);
      g.xa = adv;
      continue;
    }
    // Fix sentinel left-bearing shift so no glyph clips left (xo >= 0) or crowds right
    const lsb = Math.max(1, g.xo + hRef.hLeftBearing);
    g.xo = g.id === 47 ? 0 : Math.min(2, lsb);
    const minAdv = g.xo + g.w + 2;
    g.xa = Math.max(minAdv, g.xa);
  }

  // Center uppercase cap height vertically inside lineHeight for Garmin TEXT_JUSTIFY_VCENTER
  const lineHeight = 26;
  const capTop = Math.round((lineHeight - hRef.hCapHeight) / 2);
  const base = capTop + hRef.hCapHeight;
  for (const g of glyphs) {
    g.yo = g.pixels ? base + g.yoRelBase : 0;
  }

  // Pack glyphs into 256x512 white-on-black atlas
  const atlas = Buffer.alloc(SCALE_W * SCALE_H * 4);
  for (let i = 0; i < SCALE_W * SCALE_H; i++) {
    atlas[i * 4 + 0] = 0;
    atlas[i * 4 + 1] = 0;
    atlas[i * 4 + 2] = 0;
    atlas[i * 4 + 3] = 255;
  }

  let curX = PAD;
  let curY = PAD;
  let rowH = 0;

  // Sort by height descending for dense shelf packing
  const packOrder = [...glyphs].sort((a, b) => b.h - a.h || a.id - b.id);
  for (const g of packOrder) {
    if (!g.pixels || g.w === 0 || g.h === 0) {
      g.x = 0;
      g.y = 0;
      continue;
    }
    if (curX + g.w + PAD > SCALE_W) {
      curX = PAD;
      curY += rowH + PAD;
      rowH = 0;
    }
    if (curY + g.h + PAD > SCALE_H) {
      throw new Error(`Atlas overflow ${SCALE_W}x${SCALE_H} at char "${g.ch}"`);
    }
    g.x = curX;
    g.y = curY;
    for (let py = 0; py < g.h; py++) {
      for (let px = 0; px < g.w; px++) {
        const cov = g.pixels[py * g.w + px];
        const dst = ((curY + py) * SCALE_W + (curX + px)) * 4;
        atlas[dst + 0] = cov;
        atlas[dst + 1] = cov;
        atlas[dst + 2] = cov;
        atlas[dst + 3] = 255;
      }
    }
    curX += g.w + PAD;
    if (g.h > rowH) rowH = g.h;
  }

  const usedHeight = curY + rowH + PAD;
  const finalH = usedHeight <= 256 ? 256 : SCALE_H;
  const croppedAtlas = atlas.subarray(0, SCALE_W * finalH * 4);

  const sortedGlyphs = [...glyphs].sort((a, b) => a.id - b.id);
  const fntLines = [
    `info face="${FONT_FACE}" size=${BMFONT_SIZE} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 padding=1,1,1,1 spacing=2,2`,
    `common lineHeight=${lineHeight} base=${base} scaleW=${SCALE_W} scaleH=${finalH} pages=1 packed=0`,
    `page id=0 file="nixie_22.png"`,
    `chars count=${sortedGlyphs.length}`,
  ];
  for (const g of sortedGlyphs) {
    fntLines.push(
      `char id=${String(g.id).padEnd(4)} x=${String(g.x).padEnd(4)} y=${String(g.y).padEnd(4)} ` +
        `width=${String(g.w).padEnd(3)} height=${String(g.h).padEnd(3)} ` +
        `xoffset=${String(g.xo).padEnd(4)} yoffset=${String(g.yo).padEnd(4)} ` +
        `xadvance=${String(g.xa).padEnd(3)} page=0 chnl=15`
    );
  }
  const fntContent = fntLines.join('\n') + '\n';

  const fontsXmlContent =
    `<?xml version='1.0' encoding='utf-8'?>\n` +
    `<fonts>\n` +
    `    <font id="nixie_22" filename="nixie_22.fnt" antialias="true" />\n` +
    `</fonts>\n`;

  const pngBuf = await sharp(croppedAtlas, {
    raw: { width: SCALE_W, height: finalH, channels: 4 },
  })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const outDirs = [
    path.join(ROOT, 'garmin/resources/fonts'),
    path.join(ROOT, 'public/nixie/garmin/fonts'),
  ];
  for (const dir of outDirs) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'nixie_22.png'), pngBuf);
    fs.writeFileSync(path.join(dir, 'nixie_22.fnt'), fntContent, 'utf8');
    fs.writeFileSync(path.join(dir, 'fonts.xml'), fontsXmlContent, 'utf8');
  }

  const glyphMap = new Map(sortedGlyphs.map((g) => [g.id, g]));
  const burnIn = verifyBurnIn(glyphMap, lineHeight);
  const totalViol = burnIn.reduce((s, r) => s + r.violations, 0);
  const maxRun = Math.max(...burnIn.map((r) => r.maxRun));

  console.log(
    JSON.stringify(
      {
        font: FONT_FACE,
        glyphs: sortedGlyphs.length,
        atlas: `${SCALE_W}x${finalH}`,
        usedHeight,
        pngBytes: pngBuf.length,
        capHeight: hRef.hCapHeight,
        lineHeight,
        base,
        digitTabAdv: tabAdv,
        burnInViolations: totalViol,
        burnInMaxRun: maxRun,
        burnIn,
      },
      null,
      2
    )
  );
  if (totalViol > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
