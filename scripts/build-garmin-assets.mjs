import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_DIAL_SRC = path.join(ROOT, 'src/assets/images/garmin_dial_substrate_1797071264652.jpg');
const RAW_TUBE_PHOTO = path.join(ROOT, 'src/assets/images/nixie_in18_rect_window_1797075883553.jpg');

const OUT_DIRS = [
  path.join(ROOT, 'garmin/resources/drawables'),
  path.join(ROOT, 'public/nixie/garmin/drawables'),
];

// Canonical v1.12 Garmin L geometry — wider 376x170 time block, symmetric 39px margins (clears r=207.5 arc ticks!)
const SCREEN_S = 454;
const TUBE_W = 88;
const TUBE_H = 170;
// 39..127 | 3px | 130..218 | 18px colon (218..236) | 236..324 | 3px | 327..415  (454 - 415 = 39)
const TUBE_XS = [39, 130, 236, 327];
const BLOCK_Y = 142;
const COLON_X = 218;

// Digit/wire canvas inside the 88x170 window
const DIGIT_W = 72;
const DIGIT_H = 130;
const COLON_W = 18;
const COLON_H = 130;
const WIN_X = 8; // 8*2 + 72 = 88
const WIN_Y = 20; // 20 + 130 + 20 = 170

// Authentic physical cathode stack order: front (closest to glass) -> back (deepest)
const IN18_STACK_FRONT_TO_BACK = [3, 8, 9, 4, 0, 5, 7, 2, 6, 1];

// Exact physical honeycomb anode cage bounds inside the enlarged photorealistic 88x170 IN-18 window:
// Glass cylinder outer wall: x = 6.8..81.2 (74.4px wide), y = 7.1..163.5
// Silver honeycomb anode cage: x = 14.6..73.2 (58.6px wide), y = 26.6..134.8 (108.2px tall, center y = 80.7)
// Inside 72x130 digit canvas (offset WIN_X=8, WIN_Y=20):
// Generous safe glyph box: x = 14.5..57.5 (43px wide -> tube 22.5..65.5, 5.5px clear margin inside cage each side!)
//                          y = 14.5..107.0 (92.5px tall -> tube 34.5..127.0, centered at tube y = 80.75!)
const GLYPH_MIN_X = 14.5;
const GLYPH_MAX_X = 57.5;
const GLYPH_MIN_Y = 14.5;
const GLYPH_MAX_Y = 107.0;
const WIRE_STROKE_PX = 0.95;
const ACTIVE_STROKE_PX = 4.4;
const AOD_STROKE_PX = 3.2;

const ICON_NAMES = [
  'steps',
  'battery',
  'body_battery',
  'floors',
  'active_min',
  'stress',
  'heart',
  'temp',
  'date',
];

function getDigitDepthScale(digit) {
  const depthIdx = IN18_STACK_FRONT_TO_BACK.indexOf(digit);
  return 1.0 - depthIdx * 0.0055;
}

function arc(cx, cy, rx, ry, a0, a1, steps = 40) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const rad = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(rad), cy + ry * Math.sin(rad)]);
  }
  return pts;
}

function quadBezier(p0, p1, p2, steps = 28) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push([
      mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
      mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
    ]);
  }
  return pts;
}

// Modern Dalibor Farny R|Z568M geometric Nixie numerals
const GLYPHS = {
  0: [
    [
      ...arc(0.50, 0.25, 0.43, 0.235, 180, 360),
      [0.93, 0.75],
      ...arc(0.50, 0.75, 0.43, 0.235, 0, 180),
      [0.07, 0.25],
    ],
  ],
  1: [
    [
      [0.27, 0.145],
      [0.54, 0.02],
      [0.54, 0.98],
    ],
  ],
  2: [
    [
      ...arc(0.50, 0.24, 0.41, 0.22, 192, 378),
      ...quadBezier([0.89, 0.31], [0.81, 0.56], [0.09, 0.975]),
      [0.93, 0.975],
    ],
  ],
  3: [
    [
      ...arc(0.50, 0.245, 0.38, 0.225, 200, 448),
      [0.44, 0.47],
      ...arc(0.50, 0.725, 0.43, 0.255, -88, 165),
    ],
  ],
  4: [
    [
      [0.72, 0.98],
      [0.72, 0.02],
      [0.07, 0.675],
      [0.94, 0.675],
    ],
  ],
  5: [
    [
      [0.88, 0.025],
      [0.16, 0.025],
      [0.125, 0.425],
      ...arc(0.50, 0.695, 0.43, 0.285, -118, 168),
    ],
  ],
  6: [
    [
      ...quadBezier([0.78, 0.03], [0.18, 0.10], [0.07, 0.68]),
      ...arc(0.50, 0.715, 0.43, 0.265, 185, -175),
    ],
  ],
  7: [
    [
      [0.09, 0.025],
      [0.91, 0.025],
      ...quadBezier([0.91, 0.025], [0.58, 0.44], [0.35, 0.98]),
    ],
  ],
  8: [
    arc(0.50, 0.24, 0.37, 0.22, 0, 360),
    arc(0.50, 0.725, 0.43, 0.255, 0, 360),
  ],
  9: [
    [
      ...quadBezier([0.22, 0.97], [0.82, 0.90], [0.93, 0.32]),
      ...arc(0.50, 0.285, 0.43, 0.265, 5, 365),
    ],
  ],
};

function distSegSq(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const nx = x1 + t * dx;
  const ny = y1 + t * dy;
  return (px - nx) ** 2 + (py - ny) ** 2;
}

// Rounded-rectangle SDF centered at (cx, cy) with half-extents (hx, hy) and crisp machined corner radius r
function roundedRectSdf(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - (hx - r);
  const qy = Math.abs(py - cy) - (hy - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// 4 main rounded-rectangular architectural window openings inside TUBE_W x TUBE_H (88 x 170)
function digitWindowSdf(px, py) {
  const cx = (TUBE_W - 1) / 2;
  const cy = (TUBE_H - 1) / 2;
  // Smooth architectural machined cutout: 86 x 168 with pronounced 16.0px outer corners (12.5px inner lip)
  return roundedRectSdf(px, py, cx, cy, 43.0, 84.0, 16.0);
}

// Inner cathode cage volume strictly inside the enlarged photorealistic IN-18 honeycomb cage!
// Honeycomb cage: x = 14.6..73.2 (58.6px), y = 26.6..134.8 (108.2px, center y = 80.7)
function innerCageSdf(px, py) {
  const cx = (TUBE_W - 1) / 2;
  const cageCy = 80.7;
  return roundedRectSdf(px, py, cx, cageCy, 30.5, 54.0, 6.0);
}

// 5th central slender rounded window inside COLON_W x TUBE_H (18 x 170)
function colonWindowSdf(px, py) {
  const cx = (COLON_W - 1) / 2;
  const cy = 80.7;
  // Slender rounded window 14.4 x 112 with smooth 7.0px outer corners (4.8px inner lip)
  return roundedRectSdf(px, py, cx, cy, 7.2, 56.0, 7.0);
}

// Slender cylindrical neon colon bulb sitting inside the 5th rectangular window
function colonGlassSdf(px, py) {
  const cx = (COLON_W - 1) / 2;
  const cy = 80.7;
  return roundedRectSdf(px, py, cx, cy, 4.4, 46.0, 4.0);
}

function rasterizeGlyphAlpha(w, h, strokes, strokePx, depthScale = 1.0, ss = 4) {
  const gw = GLYPH_MAX_X - GLYPH_MIN_X;
  const gh = GLYPH_MAX_Y - GLYPH_MIN_Y;
  const cx = (GLYPH_MIN_X + GLYPH_MAX_X) / 2;
  const cy = (GLYPH_MIN_Y + GLYPH_MAX_Y) / 2;
  const radSq = (strokePx / 2) ** 2;

  const segs = [];
  for (const poly of strokes) {
    const pts = poly.map(([x, y]) => {
      const bx = GLYPH_MIN_X + x * gw;
      const by = GLYPH_MIN_Y + y * gh;
      return [cx + (bx - cx) * depthScale, cy + (by - cy) * depthScale];
    });
    for (let i = 0; i < pts.length - 1; i++) {
      segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
    }
  }

  const alpha = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let hits = 0;
      for (let sy = 0; sy < ss; sy++) {
        const py = y + (sy + 0.5) / ss;
        for (let sx = 0; sx < ss; sx++) {
          const px = x + (sx + 0.5) / ss;
          let inside = false;
          for (let k = 0; k < segs.length; k++) {
            const s = segs[k];
            if (distSegSq(px, py, s[0], s[1], s[2], s[3]) <= radSq) {
              inside = true;
              break;
            }
          }
          if (inside) hits++;
        }
      }
      alpha[y * w + x] = Math.round((hits / (ss * ss)) * 255);
    }
  }
  return alpha;
}

// Twin glowing hollow neon rings strictly inside the slender 5th colon bulb, aligned vertically with the IN-18 cage center (y = 60.5 in 18x130 -> screen y = 204 / 241)
function rasterizeRingColonAlpha(w, h, ss = 4) {
  const cx = w / 2;
  const ys = [42, 79];
  const rOuter = 3.4;
  const rInner = 1.3;
  const alpha = Buffer.alloc(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let hits = 0;
      for (let sy = 0; sy < ss; sy++) {
        const py = y + (sy + 0.5) / ss;
        for (let sx = 0; sx < ss; sx++) {
          const px = x + (sx + 0.5) / ss;
          for (const cy of ys) {
            const d = Math.hypot(px - cx, py - cy);
            if (d <= rOuter && d >= rInner) {
              hits++;
              break;
            }
          }
        }
      }
      alpha[y * w + x] = Math.round((hits / (ss * ss)) * 255);
    }
  }
  return alpha;
}

async function savePureWhiteMask(alphaBuf, w, h, filename) {
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = alphaBuf[i];
    if (a > 0) {
      rgba[i * 4] = 255;
      rgba[i * 4 + 1] = 255;
      rgba[i * 4 + 2] = 255;
      rgba[i * 4 + 3] = a;
    }
  }
  const png = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  for (const dir of OUT_DIRS) {
    fs.writeFileSync(path.join(dir, filename), png);
  }
}

function gaussianBlur1Channel(src, w, h, sigma) {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const kernel = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = v;
    sum += v;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sx = x + k;
        if (sx >= 0 && sx < w) {
          acc += src[row + sx] * kernel[k + radius];
        }
      }
      tmp[row + x] = acc;
    }
  }

  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sy = y + k;
        if (sy >= 0 && sy < h) {
          acc += tmp[sy * w + x] * kernel[k + radius];
        }
      }
      out[y * w + x] = acc;
    }
  }
  return out;
}

// Smooth, unclipped organic Gaussian plasma bloom that decays naturally to border α = 0 inside the enlarged glass cylinder
async function makeSmoothGlow(alphaBuf, w, h, sigmaInner, sigmaOuter, featherX, featherTop, featherBottom) {
  const bIn = gaussianBlur1Channel(alphaBuf, w, h, sigmaInner);
  const bOut = gaussianBlur1Channel(alphaBuf, w, h, sigmaOuter);
  const out = Buffer.alloc(w * h);

  const cosFade = (dist, margin) => {
    if (dist <= 0) return 0;
    if (dist >= margin) return 1;
    const t = dist / margin;
    return 0.5 - 0.5 * Math.cos(Math.PI * t);
  };

  for (let y = 0; y < h; y++) {
    const fTop = cosFade(y, featherTop);
    const fBot = cosFade(h - 1 - y, featherBottom);
    const fy = fTop * fBot;
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const g1 = Math.min(1, (bIn[idx] / 255) * 1.75);
      const g2 = Math.min(1, (bOut[idx] / 255) * 1.85);
      const combined = 1 - (1 - g1) * (1 - g2);

      const fx = cosFade(x, featherX) * cosFade(w - 1 - x, featherX);
      const tapered = combined * fx * fy;
      out[idx] = Math.max(0, Math.min(255, Math.round(tapered * 255)));
    }
  }
  return out;
}

function hexWireDist(x, y, size) {
  const h = size * Math.sqrt(3);
  const qx = ((x % (size * 3)) + size * 3) % (size * 3);
  const qy = ((y % h) + h) % h;
  const centers = [
    [0, 0],
    [size * 3, 0],
    [0, h],
    [size * 3, h],
    [size * 1.5, h * 0.5],
  ];
  let best = 1e9;
  let second = 1e9;
  for (const [cx, cy] of centers) {
    const d = Math.hypot(qx - cx, qy - cy);
    if (d < best) {
      second = best;
      best = d;
    } else if (d < second) {
      second = d;
    }
  }
  return (second - best) * 0.5;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Deterministic subtle brushed metal grain (no harsh speckle)
function brushNoise(u, v) {
  const s = Math.sin(u * 12.9898 + v * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// Physically-based cylindrical metallic shader (key softbox upper-left + cool right rim)
function cylMetalShade(nx, ny, roughness = 0.28) {
  const nz = Math.sqrt(Math.max(0.02, 1 - Math.min(0.98, nx * nx + ny * ny * 0.5)));
  // Key studio softbox light (upper-left front)
  const l1x = -0.54;
  const l1y = -0.28;
  const l1z = 0.79;
  const diff1 = Math.max(0, nx * l1x + ny * l1y + nz * l1z);
  const h1x = l1x;
  const h1y = l1y;
  const h1z = l1z + 1;
  const h1l = Math.hypot(h1x, h1y, h1z);
  const nh1 = Math.max(0, (nx * h1x + ny * h1y + nz * h1z) / h1l);
  const spec1 = Math.pow(nh1, Math.round(6 / (roughness * roughness)));

  // Secondary rim softbox (right)
  const l2x = 0.78;
  const l2y = -0.10;
  const l2z = 0.62;
  const diff2 = Math.max(0, nx * l2x + ny * l2y + nz * l2z);
  const h2x = l2x;
  const h2y = l2y;
  const h2z = l2z + 1;
  const h2l = Math.hypot(h2x, h2y, h2z);
  const nh2 = Math.max(0, (nx * h2x + ny * h2y + nz * h2z) / h2l);
  const spec2 = Math.pow(nh2, 22);

  // Ambient occlusion near extreme cylinder flanks
  const ao = 0.25 + 0.75 * Math.pow(nz, 0.7);
  return {
    diffuse: (0.14 + diff1 * 0.68 + diff2 * 0.26) * ao,
    specular: spec1 * 0.92 + spec2 * 0.42,
    nz,
  };
}

function innerWallLight(sdfFn, px, py) {
  const eps = 0.45;
  const gx = sdfFn(px + eps, py) - sdfFn(px - eps, py);
  const gy = sdfFn(px, py + eps) - sdfFn(px, py - eps);
  const gl = Math.hypot(gx, gy) || 1;
  const inx = -gx / gl;
  const iny = -gy / gl;
  return inx * -0.62 + iny * -0.78;
}

function windowWallCastShadow(sdfFn, px, py, bevelW, wallDepthPx) {
  const lx = -0.62;
  const ly = -0.78;
  let shadow = 0;
  const samples = [0.35, 0.68, 1.0, 1.35];
  for (const s of samples) {
    const dLight = sdfFn(px + lx * wallDepthPx * s, py + ly * wallDepthPx * s);
    if (dLight > -bevelW) {
      shadow += Math.min(1, (dLight + bevelW) / 2.8);
    }
  }
  return Math.min(1, (shadow / samples.length) * 1.15);
}

async function buildRectangularWindowShells() {
  // 1. Load & TIGHT-crop the photorealistic smooth-top IN-18 glass tube so it fills the 88x170 window generously!
  // Source: 768x1376. Glass tube spans x=170..598, dome top y=168, honeycomb cage y=290..970, smoked base y=970..1150.
  // Tight extract: left=148, top=142, width=472, height=1030 -> resized to 82x164 inside the 88x170 brushed-titanium window!
  const innerW = TUBE_W - 6; // 82
  const innerH = TUBE_H - 6; // 164
  const padX = 3;
  const padY = 3;

  const { data: photoData } = await sharp(RAW_TUBE_PHOTO)
    .extract({ left: 148, top: 142, width: 472, height: 1030 })
    .resize(innerW, innerH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.5, m1: 0.65, m2: 1.1 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const samplePhoto = (x, y) => {
    const sx = Math.max(0, Math.min(innerW - 1, x - padX));
    const sy = Math.max(0, Math.min(innerH - 1, y - padY));
    const pi = (sy * innerW + sx) * 4;
    return [photoData[pi], photoData[pi + 1], photoData[pi + 2]];
  };

  // Filmic highlight shoulder compression: tames harsh white studio reflections while preserving crisp silver mesh & glass depth
  const compressHighlight = (val, knee, slope) => {
    if (val <= knee) return val;
    return knee + (val - knee) * slope;
  };

  const backRgba = Buffer.alloc(TUBE_W * TUBE_H * 4);
  const frontRgba = Buffer.alloc(TUBE_W * TUBE_H * 4);
  const cx = (TUBE_W - 1) / 2;
  const bevelW = 3.5;

  // 1A. shell_back_l.png (88x170) — Enlarged, low-glare photorealistic IN-18 glass tube seated inside a sleek rectangular titanium window
  for (let y = 0; y < TUBE_H; y++) {
    for (let x = 0; x < TUBE_W; x++) {
      const idx = (y * TUBE_W + x) * 4;
      const dWin = digitWindowSdf(x + 0.5, y + 0.5);
      if (dWin > 0.6) continue;
      const outerA = Math.max(0, Math.min(1, 0.6 - dWin));

      let r = 0;
      let g = 0;
      let b = 0;

      if (dWin > -bevelW) {
        // Sleek 3.5px machined dark brushed-titanium rectangular window bevel (matches dial cutout & colon window)
        const wallDot = innerWallLight(digitWindowSdf, x + 0.5, y + 0.5);
        const depthT = (dWin + bevelW) / bevelW; // 0 at inner lip -> 1 at outer dial face
        const litSide = Math.max(0, wallDot);
        const darkSide = Math.max(0, -wallDot);
        const lipCrest = Math.exp(-(((depthT - 0.85) / 0.18) ** 2));
        const grain = (brushNoise(x, y * 2) - 0.5) * 4;
        const bevelVal =
          17 +
          litSide * (42 + 34 * lipCrest) * (0.38 + 0.62 * depthT) -
          darkSide * 10 * (1 - depthT * 0.45) +
          grain;
        const v = Math.max(6, Math.min(108, bevelVal));
        r = v * 0.94;
        g = v * 0.97;
        b = v * 1.03;
      } else {
        const [pr, pg, pb] = samplePhoto(x, y);
        const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb;

        // Neutral cool-steel grade so all 6 Garmin :tintColor presets harmonize naturally
        r = pr * 0.70 + lum * 0.29;
        g = pg * 0.70 + lum * 0.30;
        b = pb * 0.70 + lum * 0.32;

        // 1) Tame bright studio softbox glare on the smooth glass top dome (y < 32) and curved glass walls (dxC > 27)
        const dxC = Math.abs(x + 0.5 - cx);
        const domeFactor = 1 - smoothstep(10, 32, y);
        const wallFactor = smoothstep(26, 36, dxC);
        const glareZone = Math.max(domeFactor, wallFactor * 0.75);

        const curLum = Math.max(1, 0.299 * r + 0.587 * g + 0.114 * b);
        const knee = 104 - glareZone * 38; // 66 on bright dome/wall glare, 104 inside mesh
        const slope = 0.48 - glareZone * 0.20; // stronger roll-off on white softbox glare
        const targetLum = compressHighlight(curLum, knee, slope);
        const lumScale = targetLum / curLum;
        r *= lumScale;
        g *= lumScale;
        b *= lumScale;

        // 2) Rich dark horology contrast inside the enlarged honeycomb cage (x=14..74, y=26..135) so active neon digits pop
        const inCage = x >= 14 && x <= 74 && y >= 26 && y <= 135;
        if (inCage) {
          const darkDeepen = 0.62 + 0.38 * smoothstep(32, 155, curLum);
          r *= darkDeepen;
          g *= darkDeepen;
          b *= darkDeepen;
        }

        // 3) Gently tuck & dim bottom smoked-glass socket into deep recessed watch shadow (y = 134..166)
        if (y > 133) {
          const baseFade = smoothstep(133, 152, y);
          const mul = 1 - 0.56 * baseFade;
          r *= mul;
          g *= mul;
          b *= mul;
        }

        // 4) Soft recessed window cavity ambient occlusion right next to the 3.5px titanium bezel wall
        const innerD = -dWin - bevelW;
        if (innerD < 3.5) {
          const ao = 0.62 + 0.38 * smoothstep(0, 3.5, innerD);
          r *= ao;
          g *= ao;
          b *= ao;
        }
      }

      backRgba[idx] = Math.max(0, Math.min(255, Math.round(r)));
      backRgba[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      backRgba[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      backRgba[idx + 3] = Math.round(outerA * 255);
    }
  }

  // 1B. shell_front_l.png (88x170) — Real photographic 3D honeycomb anode mesh IN FRONT of the digit + curved borosilicate glass depth + recessed window cast shadow!
  // Extract pixel-aligned 3D honeycomb wire ridges directly from the tight-cropped IN-18 macro photo via local high-pass luminance.
  const photoLum = new Float32Array(innerW * innerH);
  for (let py = 0; py < innerH; py++) {
    for (let px = 0; px < innerW; px++) {
      const pi = (py * innerW + px) * 4;
      photoLum[py * innerW + px] =
        0.299 * photoData[pi] + 0.587 * photoData[pi + 1] + 0.114 * photoData[pi + 2];
    }
  }
  const photoLocalBg = gaussianBlur1Channel(photoLum, innerW, innerH, 2.1);

  const ss = 4;
  for (let y = 0; y < TUBE_H; y++) {
    for (let x = 0; x < TUBE_W; x++) {
      const idx = (y * TUBE_W + x) * 4;
      const dWin = digitWindowSdf(x + 0.5, y + 0.5);
      if (dWin > -bevelW + 0.3) continue; // Strictly inside rectangular window aperture!

      const innerD = -dWin - bevelW;
      const [pR, pG, pB] = samplePhoto(x, y);
      const pLum = (0.299 * pR + 0.587 * pG + 0.114 * pB) / 255;

      // Start transparent and composite physical front layers in true optical order (back -> front):
      // Layer A: Real 3D photographic honeycomb anode mesh wires physically IN FRONT of the glowing digit!
      // Open hexagonal holes stay alpha = 0 so plasma shines at 100% brilliance; thin metal ribs cast authentic backlit gunmetal silhouette.
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      const overBlend = (sr, sg, sb, sa) => {
        if (sa <= 0.002) return;
        const outA = sa + a * (1 - sa);
        if (outA > 0.0001) {
          r = (sr * sa + r * a * (1 - sa)) / outA;
          g = (sg * sa + g * a * (1 - sa)) / outA;
          b = (sb * sa + b * a * (1 - sa)) / outA;
          a = outA;
        }
      };

      const sx = x - padX;
      const sy = y - padY;
      if (sx >= 0 && sx < innerW && sy >= 0 && sy < innerH) {
        // Honeycomb anode cage footprint inside 88x170: x = 14.6..73.2, y = 26.6..134.8
        const cageEnvX = smoothstep(13.5, 16.5, x) * (1 - smoothstep(71.5, 74.5, x));
        const cageEnvY = smoothstep(25.5, 29.0, y) * (1 - smoothstep(132.5, 136.0, y));
        const cageEnv = cageEnvX * cageEnvY;

        if (cageEnv > 0.01) {
          const pi = sy * innerW + sx;
          const ridge = photoLum[pi] - photoLocalBg[pi]; // >0 on hex wire ribs, <=0 inside open hex holes
          // Smoothly isolate ONLY the crisp front metallic hex ribs while keeping hexagonal openings completely clear (0% alpha)
          const wireMask = smoothstep(11.5, 31.0, ridge) * cageEnv;
          if (wireMask > 0.01) {
            // Backlit dark gunmetal/steel wire silhouette — works cleanly over all 6 lamp colors!
            // Slightly stronger near curved cylinder flanks where mesh density visually foreshortens
            const dxNorm = Math.min(1, Math.abs(x + 0.5 - cx) / 29.5);
            const wireAlpha = wireMask * (0.38 + 0.14 * dxNorm * dxNorm);
            overBlend(24, 23, 26, wireAlpha);
          }

          // Top & bottom thin stainless anode collars (y = 26..30.5 & y = 131..135) physically overlap top/bottom plasma bloom
          const topRim = smoothstep(25.5, 27.5, y) * (1 - smoothstep(29.5, 31.8, y)) * cageEnvX;
          const botRim = smoothstep(130.5, 132.5, y) * (1 - smoothstep(134.5, 136.5, y)) * cageEnvX;
          const rimEnv = Math.max(topRim, botRim);
          if (rimEnv > 0.01 && pLum > 0.25) {
            overBlend(42, 44, 48, rimEnv * 0.42);
          }
        }
      }

      // Layer B: Curved cylindrical borosilicate glass wall optical depth (gentle edge Fresnel darkening + subtle curved sheen)
      const dxC = Math.abs(x + 0.5 - cx);
      const nx = (x + 0.5 - cx) / 37.0; // glass cylinder half-width ~37.2px
      if (Math.abs(nx) < 1.0 && y >= 8 && y <= 158) {
        const vGlass = smoothstep(7, 18, y) * smoothstep(161, 144, y);
        // Subtle smoky glass wall thickness curving around the sides of the digit
        const edgeCurve = smoothstep(0.68, 0.98, Math.abs(nx)) * vGlass;
        if (edgeCurve > 0.005) {
          overBlend(6, 8, 12, edgeCurve * 0.30);
        }

        // Restrained curved borosilicate glass reflections passing OVER the mesh & glowing filament
        // (low-glare, just enough vertical cylindrical curvature cue so the glass feels physically in front!)
        const leftCurvedRibbon = Math.exp(-(((nx + 0.62) / 0.12) ** 2)) * 0.13 * vGlass;
        const leftEdgeRim = Math.exp(-(((nx + 0.88) / 0.055) ** 2)) * 0.11 * vGlass;
        const rightRimSheen = Math.exp(-(((nx - 0.85) / 0.065) ** 2)) * 0.095 * vGlass;
        const topDomeGlint =
          y >= 8 && y <= 26 && dxC <= 34
            ? smoothstep(27, 14, y) * (1 - smoothstep(28, 35, dxC)) * smoothstep(0.42, 0.92, pLum) * 0.11
            : 0;
        const specA = Math.min(0.18, leftCurvedRibbon + leftEdgeRim + rightRimSheen + topDomeGlint);
        if (specA > 0.004) {
          overBlend(234, 240, 250, specA);
        }
      }

      // Layer C: Architectural cast shadow from the top-left rectangular titanium window wall onto the tube & glowing interior!
      const castSh = windowWallCastShadow(digitWindowSdf, x + 0.5, y + 0.5, bevelW, 6.2) * 0.60;
      const creaseSh = innerD < 3.8 ? Math.pow(1 - innerD / 3.8, 2.0) * 0.46 : 0;
      const totalShadow = Math.min(0.75, Math.max(castSh, creaseSh));
      if (totalShadow > 0.004) {
        overBlend(2, 3, 5, totalShadow);
      }

      if (a > 0.004) {
        frontRgba[idx] = Math.round(Math.min(255, r));
        frontRgba[idx + 1] = Math.round(Math.min(255, g));
        frontRgba[idx + 2] = Math.round(Math.min(255, b));
        frontRgba[idx + 3] = Math.round(Math.min(255, a * 255));
      }
    }
  }

  // 2. colon_shell_l.png (18 x 170) — 5th dedicated RECTANGULAR window matching the brushed-titanium photo aesthetic!
  const colonShellRgba = Buffer.alloc(COLON_W * TUBE_H * 4);
  const ccx = (COLON_W - 1) / 2;
  const colonBevel = 2.2;
  for (let y = 0; y < TUBE_H; y++) {
    for (let x = 0; x < COLON_W; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < ss; sy++) {
        const py = y + (sy + 0.5) / ss;
        for (let sx = 0; sx < ss; sx++) {
          const px = x + (sx + 0.5) / ss;
          const dWin = colonWindowSdf(px, py);
          if (dWin > 0.55) continue;

          const outerA = Math.max(0, Math.min(1, 0.55 - dWin));
          const wallDot = innerWallLight(colonWindowSdf, px, py);

          let r = 3;
          let g = 3;
          let b = 4;

          if (dWin > -colonBevel) {
            const depthT = (dWin + colonBevel) / colonBevel;
            const litSide = Math.max(0, wallDot);
            const darkSide = Math.max(0, -wallDot);
            const lipCrest = Math.exp(-(((depthT - 0.86) / 0.16) ** 2));
            const grain = (brushNoise(Math.floor(px), Math.floor(py * 2)) - 0.5) * 4;
            const bevelVal =
              15 +
              litSide * (42 + 34 * lipCrest) * (0.4 + 0.6 * depthT) -
              darkSide * 9 * (1 - depthT * 0.5) +
              grain;
            const v = Math.max(5, Math.min(108, bevelVal));
            r = v * 0.94;
            g = v * 0.97;
            b = v * 1.03;
          } else {
            const dBulb = colonGlassSdf(px, py);
            if (dBulb <= 0.45) {
              const nx = Math.max(-0.98, Math.min(0.98, (px - ccx) / 4.4));
              const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx));
              const rim = Math.exp(-(((dBulb + 1.0) / 0.75) ** 2)) * 34;
              r = 6 + nz * 10 + rim * 0.92;
              g = 7 + nz * 11 + rim * 0.96;
              b = 9 + nz * 13 + rim * 1.06;

              // Fine internal electrode wire
              if (Math.abs(px - ccx) < 0.55 && py > 41 && py < 120) {
                r = 44;
                g = 46;
                b = 52;
              }
              // Miniature smooth brushed stainless end-caps
              if ((py > 40 && py < 44) || (py > 117 && py < 121)) {
                if (Math.abs(nx) < 0.78) {
                  const m = cylMetalShade(nx, 0, 0.28);
                  const ml = 26 + m.diffuse * 78 + m.specular * 48;
                  r = ml * 0.94;
                  g = ml * 0.97;
                  b = ml * 1.04;
                }
              }
              const glassGlint = Math.exp(-(((nx + 0.62) / 0.18) ** 2)) * 22;
              r += glassGlint * 0.94;
              g += glassGlint * 0.97;
              b += glassGlint * 1.06;
            }

            const castSh = windowWallCastShadow(colonWindowSdf, px, py, colonBevel, 4.2) * 0.62;
            r *= 1 - castSh;
            g *= 1 - castSh;
            b *= 1 - castSh;
          }

          rAcc += r * outerA;
          gAcc += g * outerA;
          bAcc += b * outerA;
          aAcc += outerA;
        }
      }

      const n = ss * ss;
      const idx = (y * COLON_W + x) * 4;
      const aNorm = aAcc / n;
      if (aNorm > 0.002) {
        colonShellRgba[idx] = Math.round(Math.min(255, rAcc / aAcc));
        colonShellRgba[idx + 1] = Math.round(Math.min(255, gAcc / aAcc));
        colonShellRgba[idx + 2] = Math.round(Math.min(255, bAcc / aAcc));
        colonShellRgba[idx + 3] = Math.round(Math.min(255, aNorm * 255));
      }
    }
  }

  const shellBackPng = await sharp(backRgba, {
    raw: { width: TUBE_W, height: TUBE_H, channels: 4 },
  })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const shellFrontPng = await sharp(frontRgba, {
    raw: { width: TUBE_W, height: TUBE_H, channels: 4 },
  })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const colonShellPng = await sharp(colonShellRgba, {
    raw: { width: COLON_W, height: TUBE_H, channels: 4 },
  })
    .png({ compressionLevel: 9 })
    .toBuffer();

  fs.writeFileSync(path.join(ROOT, 'assets/raw/shell_raw.png'), shellBackPng);

  for (const dir of OUT_DIRS) {
    fs.writeFileSync(path.join(dir, 'shell_back_l.png'), shellBackPng);
    fs.writeFileSync(path.join(dir, 'shell_front_l.png'), shellFrontPng);
    fs.writeFileSync(path.join(dir, 'colon_shell_l.png'), colonShellPng);
  }
  console.log(`Built 5 PHOTOREALISTIC IN-18 rectangular window shells (${TUBE_W}x${TUBE_H} & ${COLON_W}x${TUBE_H})`);
}

async function buildDialBackdropWithFiveRectWindows() {
  const S = SCREEN_S;
  const cx = S / 2;
  const cy = S / 2;

  const { data } = await sharp(RAW_DIAL_SRC)
    .resize(S, S, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Pre-bake 34% Active opacity directly into opaque RGB (no alpha channel -> 16-bit RGB565 in Garmin Graphics Pool,
  // halving RAM from ~805 KB to ~402 KB and eliminating 206k alpha blends/frame since Dc.drawBitmap has no :alpha option!)
  const DIAL_OPACITY = 0.34;
  const outRgb = Buffer.alloc(S * S * 3);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = y * S + x;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > 227) continue;

      const edgeFade = dist > 223 ? Math.max(0, (227 - dist) / 4) : 1;

      let minWinD = 1e9;
      let winNormalDot = 0;

      for (const tx of TUBE_XS) {
        const lx = x - tx;
        const ly = y - BLOCK_Y;
        const d = digitWindowSdf(lx, ly);
        if (d < minWinD) {
          minWinD = d;
          winNormalDot = innerWallLight(digitWindowSdf, lx, ly);
        }
      }
      {
        const lx = x - COLON_X;
        const ly = y - BLOCK_Y;
        const d = colonWindowSdf(lx, ly);
        if (d < minWinD) {
          minWinD = d;
          winNormalDot = innerWallLight(colonWindowSdf, lx, ly);
        }
      }

      // Inside any of the 5 rounded wall openings -> pure #000000!
      if (minWinD <= 0.0) {
        continue;
      }

      const grade = 0.44 * edgeFade;
      let r = data[idx * 4] * grade;
      let g = data[idx * 4 + 1] * grade;
      let b = data[idx * 4 + 2] * grade * 1.06;

      // Crisp machined outer chamfer around each rounded window on the dial plate
      if (minWinD < 2.6) {
        const t = 1 - minWinD / 2.6;
        const outerLight = -winNormalDot;
        const lift = Math.max(0, outerLight) * 42 * t;
        const drop = Math.max(0, -outerLight) * 14 * t;
        r = r * (1 - 0.25 * t) + lift - drop;
        g = g * (1 - 0.25 * t) + lift - drop;
        b = b * (1 - 0.25 * t) + lift * 1.08 - drop;
      }

      outRgb[idx * 3] = Math.max(0, Math.min(255, Math.round(r * DIAL_OPACITY)));
      outRgb[idx * 3 + 1] = Math.max(0, Math.min(255, Math.round(g * DIAL_OPACITY)));
      outRgb[idx * 3 + 2] = Math.max(0, Math.min(255, Math.round(b * DIAL_OPACITY)));
    }
  }

  const dialPng = await sharp(outRgb, { raw: { width: S, height: S, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toBuffer();

  for (const dir of OUT_DIRS) {
    fs.writeFileSync(path.join(dir, 'dial_bg_l.png'), dialPng);
  }
  console.log('Built opaque pre-baked 34% dial_bg_l.png (454x454 RGB, 5 rounded beveled windows)');
}

async function buildContainedDaliborFarnyDigitsAndColons() {
  // Single pre-composited cathode wire stack (72x130) with pre-baked ~18% alpha (replaces 10 wire_0..9_l.png -> -9 files, -32 drawBitmap2 calls/min!)
  const wireStackAcc = new Float32Array(DIGIT_W * DIGIT_H);

  for (let depthIdx = IN18_STACK_FRONT_TO_BACK.length - 1; depthIdx >= 0; depthIdx--) {
    const d = IN18_STACK_FRONT_TO_BACK[depthIdx];
    const scale = getDigitDepthScale(d);
    const wireAlpha = rasterizeGlyphAlpha(DIGIT_W, DIGIT_H, GLYPHS[d], WIRE_STROKE_PX, scale, 4);
    // Subtle physical depth falloff: front wires slightly clearer (~17%), deep back wires softer (~9%)
    const depthWeight = 0.09 + 0.08 * (1 - depthIdx / (IN18_STACK_FRONT_TO_BACK.length - 1));
    for (let i = 0; i < wireStackAcc.length; i++) {
      const a = (wireAlpha[i] / 255) * depthWeight;
      if (a > 0) {
        wireStackAcc[i] = wireStackAcc[i] + a * (1 - wireStackAcc[i]);
      }
    }
  }

  const wireStackBuf = Buffer.alloc(DIGIT_W * DIGIT_H);
  for (let i = 0; i < wireStackBuf.length; i++) {
    // Cap pre-baked alpha at 48 (~18.8%) so drawBitmap2(:tintColor) looks authentic without needing runtime :alpha
    wireStackBuf[i] = Math.min(48, Math.round(wireStackAcc[i] * 255));
  }
  await savePureWhiteMask(wireStackBuf, DIGIT_W, DIGIT_H, 'wire_stack_l.png');

  // Remove obsolete per-digit wire_0..9_l.png files cleanly
  for (const dir of OUT_DIRS) {
    for (let d = 0; d < 10; d++) {
      const oldPath = path.join(dir, `wire_${d}_l.png`);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }
  }

  for (let d = 0; d < 10; d++) {
    const scale = getDigitDepthScale(d);

    const activeAlpha = rasterizeGlyphAlpha(DIGIT_W, DIGIT_H, GLYPHS[d], ACTIVE_STROKE_PX, scale, 4);
    await savePureWhiteMask(activeAlpha, DIGIT_W, DIGIT_H, `digit_${d}_l.png`);

    // Smooth unclipped organic plasma glow (decays cleanly to 0 at 72x130 edge, 100% inside 74.4px glass tube!)
    const glowAlpha = await makeSmoothGlow(
      activeAlpha,
      DIGIT_W,
      DIGIT_H,
      2.0,
      4.5,
      11,
      10,
      14
    );
    await savePureWhiteMask(glowAlpha, DIGIT_W, DIGIT_H, `glow_${d}_l.png`);

    const aodAlpha = rasterizeGlyphAlpha(DIGIT_W, DIGIT_H, GLYPHS[d], AOD_STROKE_PX, scale, 4);
    await savePureWhiteMask(aodAlpha, DIGIT_W, DIGIT_H, `aod_digit_${d}.png`);
  }

  const colonAlpha = rasterizeRingColonAlpha(COLON_W, COLON_H, 4);
  await savePureWhiteMask(colonAlpha, COLON_W, COLON_H, 'colon_l.png');

  const glowColonAlpha = await makeSmoothGlow(
    colonAlpha,
    COLON_W,
    COLON_H,
    1.2,
    2.4,
    4,
    8,
    8
  );
  await savePureWhiteMask(glowColonAlpha, COLON_W, COLON_H, 'glow_colon_l.png');

  console.log('Built wire_stack_l, active digits, smooth glows, 3.2px AOD digits & colon');
}

async function rasterizeWhiteIconFromSvg(svgStr, size) {
  const { data } = await sharp(Buffer.from(svgStr), { density: 288 })
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Enforce strict pure-white RGBA mask (RGB = 255 whenever alpha > 0, zero sub-threshold fringe)
  const out = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const a = data[i * 4 + 3];
    if (a >= 12) {
      out[i * 4] = 255;
      out[i * 4 + 1] = 255;
      out[i * 4 + 2] = 255;
      out[i * 4 + 3] = a;
    }
  }
  return sharp(out, { raw: { width: size, height: size, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function buildZeroTransformIcons() {
  const iconsDir = path.join(ROOT, 'assets/icons');
  for (const name of ICON_NAMES) {
    const svgRaw = fs.readFileSync(path.join(iconsDir, `${name}.svg`), 'utf8');

    // 1. Active peripheral slots 1-4: crisp 24x24
    const png24 = await rasterizeWhiteIconFromSvg(svgRaw, 24);
    // 2. Active header slots L/R: native 18x18 (zero runtime :transform!)
    const svgSm = svgRaw.replace(/stroke-width="[^"]+"/, 'stroke-width="2.1"');
    const png18 = await rasterizeWhiteIconFromSvg(svgSm, 18);
    // 3. AOD all slots: thin 1.35px stroke-only 20x20 outline (burn-in safe + low OLED power + zero runtime :transform!)
    const svgAod = svgRaw.replace(/stroke-width="[^"]+"/, 'stroke-width="1.35"');
    const pngAod = await rasterizeWhiteIconFromSvg(svgAod, 20);

    for (const dir of OUT_DIRS) {
      fs.writeFileSync(path.join(dir, `icon_${name}.png`), png24);
      fs.writeFileSync(path.join(dir, `icon_${name}_sm.png`), png18);
      fs.writeFileSync(path.join(dir, `icon_${name}_aod.png`), pngAod);
    }
  }
  console.log('Built 27 zero-transform pure-white icons (9x 24px Active, 9x 18px Header, 9x 20px thin AOD)');
}

function writeCanonicalDrawablesXml() {
  const ids = [
    'dial_bg_l',
    'shell_back_l',
    'shell_front_l',
    'colon_shell_l',
    'wire_stack_l',
  ];
  for (let d = 0; d < 10; d++) {
    ids.push(`digit_${d}_l`, `glow_${d}_l`);
  }
  ids.push('colon_l', 'glow_colon_l');
  for (let d = 0; d < 10; d++) {
    ids.push(`aod_digit_${d}`);
  }
  for (const name of ICON_NAMES) {
    ids.push(`icon_${name}`, `icon_${name}_sm`, `icon_${name}_aod`);
  }

  const lines = [
    '<drawables>',
    ...ids.map((id) => `    <bitmap id="${id}" filename="${id}.png" packingFormat="png" />`),
    '</drawables>',
    '',
  ];
  const xml = lines.join('\n');
  for (const dir of OUT_DIRS) {
    fs.writeFileSync(path.join(dir, 'drawables.xml'), xml, 'utf8');
  }
  console.log(`Wrote canonical drawables.xml (${ids.length} bitmaps, packingFormat="png", zero <palette>)`);
}

async function main() {
  await buildRectangularWindowShells();
  await buildDialBackdropWithFiveRectWindows();
  await buildContainedDaliborFarnyDigitsAndColons();
  await buildZeroTransformIcons();
  writeCanonicalDrawablesXml();
  console.log('ALL 64 GARMIN L v1.13 AUDITED & OPTIMIZED ASSETS REBUILT SUCCESSFULLY.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
