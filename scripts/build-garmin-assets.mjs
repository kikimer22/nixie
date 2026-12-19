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

// Canonical v1.16 Garmin L geometry — wider 376x170 time block, symmetric 39px margins (clears r=207.5 arc ticks!)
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
const AOD_OUTER_R = 2.75;
const AOD_INNER_R = 1.45;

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

// Slender cylindrical neon colon bulb silhouette in COLON_W x TUBE_H (18 x 170)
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

// True hollow perimeter outline tracing the outer silhouette of the Active digit with an empty #000000 core
function rasterizeHollowGlyphAlpha(w, h, strokes, outerR, innerR, depthScale = 1.0, ss = 4) {
  const gw = GLYPH_MAX_X - GLYPH_MIN_X;
  const gh = GLYPH_MAX_Y - GLYPH_MIN_Y;
  const cx = (GLYPH_MIN_X + GLYPH_MAX_X) / 2;
  const cy = (GLYPH_MIN_Y + GLYPH_MAX_Y) / 2;
  const outerSq = outerR * outerR;
  const innerSq = innerR * innerR;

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
          let minD2 = 1e9;
          for (let k = 0; k < segs.length; k++) {
            const s = segs[k];
            const d2 = distSegSq(px, py, s[0], s[1], s[2], s[3]);
            if (d2 < minD2) minD2 = d2;
          }
          if (minD2 <= outerSq && minD2 >= innerSq) hits++;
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


// Shared sub-pixel analytical IN-18 borosilicate glass capsule silhouette in 88x170 space
// Matched directly to nixie_in18_rect_window_1797075883553.jpg (walls x=7.6..80.4, smooth dome y=7.5 rTop=25.5, base y=165 rBot=22.0)
function glassCapsuleSdf(px, py) {
  const halfW = 36.4;
  const topY = 7.5;
  const botY = 165.0;
  const rTop = 25.5;
  const rBot = 22.0;
  const dx = Math.abs(px - 44.0);
  if (py < topY + rTop) {
    const qx = Math.max(0, dx - (halfW - rTop));
    const qy = topY + rTop - py;
    return Math.hypot(qx, qy) - rTop;
  }
  if (py > botY - rBot) {
    const qx = Math.max(0, dx - (halfW - rBot));
    const qy = py - (botY - rBot);
    return Math.hypot(qx, qy) - rBot;
  }
  return dx - halfW;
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

  const cx = (TUBE_W - 1) / 2; // 43.5
  const backRgba = Buffer.alloc(TUBE_W * TUBE_H * 4);
  const frontRgba = Buffer.alloc(TUBE_W * TUBE_H * 4);

  // 1A. shell_back_l.png (88x170) — Photorealistic borderless IN-18 borosilicate glass capsule (background behind bulb cleanly removed, realistic glass luster preserved with soft controlled highlights)
  for (let y = 0; y < TUBE_H; y++) {
    for (let x = 0; x < TUBE_W; x++) {
      const idx = (y * TUBE_W + x) * 4;
      const dGlass = glassCapsuleSdf(x + 0.5, y + 0.5);
      // Cleanly cut out everything outside the borosilicate glass bulb (zero cavity background, zero chunky borders)
      if (dGlass > 0.7) continue;
      const outerA = Math.max(0, Math.min(1, (0.7 - dGlass) / 1.2));

      const [pr, pg, pb] = samplePhoto(x, y);
      const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb;

      // Preserve authentic cool-borosilicate & brushed-steel photographic tone across all 6 :tintColor presets
      let r = pr * 0.76 + lum * 0.24;
      let g = pg * 0.76 + lum * 0.24;
      let b = pb * 0.76 + lum * 0.26;

      // 1) Controlled filmic highlight shoulder: keeps realistic 3D glass curvature & crisp dome meniscus while taming ONLY harsh pure-white softbox hot spots
      const dxC = Math.abs(x + 0.5 - 44.0);
      const domeFactor = 1 - smoothstep(10, 32, y);
      const wallFactor = smoothstep(28, 36.2, dxC);
      const glareZone = Math.max(domeFactor, wallFactor * 0.7);

      const curLum = Math.max(1, 0.299 * r + 0.587 * g + 0.114 * b);
      const knee = 110 - glareZone * 32; // 78 on glass dome/walls (natural silver-glass sheen), 110 inside honeycomb cage
      const slope = 0.44 - glareZone * 0.12; // 0.32 gentle roll-off on dome glare, 0.44 on metallic mesh
      const targetLum = compressHighlight(curLum, knee, slope);
      const lumScale = targetLum / curLum;
      r *= lumScale;
      g *= lumScale;
      b *= lumScale;

      // Soften ONLY the brightest overexposed white softbox patch on the top dome (keep dark glass & crisp rim completely intact!)
      if (domeFactor > 0.01 && curLum > 95) {
        const brightPatch = smoothstep(95, 190, curLum) * domeFactor;
        const patchTame = 1 - brightPatch * 0.24;
        r *= patchTame;
        g *= patchTame;
        b *= patchTame;
      }

      // 2) Balanced contrast inside the honeycomb cage (x=14..74, y=26..135): deep dark interior voids + crisp bright steel hex ribs
      const inCage = x >= 14 && x <= 74 && y >= 26 && y <= 135;
      if (inCage) {
        const darkDeepen = 0.68 + 0.32 * smoothstep(30, 140, curLum);
        r *= darkDeepen;
        g *= darkDeepen;
        b *= darkDeepen;
      }

      // 3) Natural recessed shadow on bottom glass socket (preserves subtle cathode pins & glass base realism)
      if (y > 136) {
        const baseFade = smoothstep(136, 162, y);
        const mul = 1 - 0.42 * baseFade;
        r *= mul;
        g *= mul;
        b *= mul;
      }

      // 4) Crisp thin borosilicate glass rim refraction right inside the outer contour so the tube reads as real blown glass
      const rimBand = Math.exp(-(((dGlass + 1.35) / 0.85) ** 2)) * (1 - smoothstep(140, 163, y));
      const sideBias = 0.55 + 0.45 * smoothstep(18, 35, dxC);
      const rimBoost = rimBand * 22 * sideBias;
      r += rimBoost * 0.90;
      g += rimBoost * 0.96;
      b += rimBoost * 1.08;

      backRgba[idx] = Math.max(0, Math.min(255, Math.round(r)));
      backRgba[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      backRgba[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      backRgba[idx + 3] = Math.round(outerA * 255);
    }
  }

  // 1B. shell_front_l.png (88x170) — Real 3D photographic honeycomb anode mesh IN FRONT of the digit + realistic curved borosilicate glass optical depth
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
      const dGlass = glassCapsuleSdf(x + 0.5, y + 0.5);
      if (dGlass > 0.0) continue; // Strictly inside glass bulb!

      const [pR, pG, pB] = samplePhoto(x, y);
      const pLum = (0.299 * pR + 0.587 * pG + 0.114 * pB) / 255;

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

      // Layer A: Real 3D photographic honeycomb anode mesh wires physically IN FRONT of the glowing digit
      const sx = x - padX;
      const sy = y - padY;
      if (sx >= 0 && sx < innerW && sy >= 0 && sy < innerH) {
        const cageEnvX = smoothstep(13.5, 16.5, x) * (1 - smoothstep(71.5, 74.5, x));
        const cageEnvY = smoothstep(25.5, 29.0, y) * (1 - smoothstep(132.5, 136.0, y));
        const cageEnv = cageEnvX * cageEnvY;

        if (cageEnv > 0.01) {
          const pi = sy * innerW + sx;
          const ridge = photoLum[pi] - photoLocalBg[pi];
          const wireMask = smoothstep(11.5, 31.0, ridge) * cageEnv;
          if (wireMask > 0.01) {
            const dxNorm = Math.min(1, Math.abs(x + 0.5 - cx) / 29.5);
            const wireAlpha = wireMask * (0.36 + 0.14 * dxNorm * dxNorm);
            overBlend(24, 24, 28, wireAlpha);
          }

          const topRim = smoothstep(25.5, 27.5, y) * (1 - smoothstep(29.5, 31.8, y)) * cageEnvX;
          const botRim = smoothstep(130.5, 132.5, y) * (1 - smoothstep(134.5, 136.5, y)) * cageEnvX;
          const rimEnv = Math.max(topRim, botRim);
          if (rimEnv > 0.01 && pLum > 0.25) {
            overBlend(44, 46, 50, rimEnv * 0.38);
          }
        }
      }

      // Layer B: Authentic curved borosilicate glass depth (smoky glass wall thickness + crisp, controlled vertical reflections <= 0.13)
      const nx = (x + 0.5 - 44.0) / 36.4;
      if (Math.abs(nx) < 1.0 && y >= 8 && y <= 158) {
        const vGlass = smoothstep(8, 20, y) * smoothstep(160, 144, y);
        const edgeCurve = smoothstep(0.72, 0.98, Math.abs(nx)) * vGlass;
        if (edgeCurve > 0.005) {
          overBlend(5, 7, 10, edgeCurve * 0.26);
        }

        const leftCurvedRibbon = Math.exp(-(((nx + 0.64) / 0.10) ** 2)) * 0.095 * vGlass;
        const leftEdgeRim = Math.exp(-(((nx + 0.91) / 0.045) ** 2)) * 0.085 * vGlass;
        const rightRimSheen = Math.exp(-(((nx - 0.89) / 0.055) ** 2)) * 0.070 * vGlass;
        const specA = Math.min(0.13, leftCurvedRibbon + leftEdgeRim + rightRimSheen);
        if (specA > 0.004) {
          overBlend(232, 240, 250, specA);
        }
      }

      if (a > 0.004) {
        frontRgba[idx] = Math.round(Math.min(255, r));
        frontRgba[idx + 1] = Math.round(Math.min(255, g));
        frontRgba[idx + 2] = Math.round(Math.min(255, b));
        frontRgba[idx + 3] = Math.round(Math.min(255, a * 255));
      }
    }
  }

  // 2. colon_shell_l.png (18 x 170) — Crisp borderless miniature glass neon colon bulb matching the IN-18 glass realism
  const colonShellRgba = Buffer.alloc(COLON_W * TUBE_H * 4);
  const ccx = (COLON_W - 1) / 2;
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
          const dBulb = colonGlassSdf(px, py);
          if (dBulb > 0.6) continue;

          const outerA = Math.max(0, Math.min(1, (0.6 - dBulb) / 1.0));
          const nx = Math.max(-0.98, Math.min(0.98, (px - ccx) / 4.4));
          const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx));
          const rim = Math.exp(-(((dBulb + 0.95) / 0.7) ** 2)) * 32;
          let r = 6 + nz * 10 + rim * 0.92;
          let g = 7 + nz * 11 + rim * 0.96;
          let b = 9 + nz * 13 + rim * 1.08;

          // Fine internal electrode wire
          if (Math.abs(px - ccx) < 0.55 && py > 41 && py < 120) {
            r = 46;
            g = 48;
            b = 54;
          }
          // Miniature dark gunmetal end-caps matching the IN-18 anode rivets
          if ((py > 40 && py < 44) || (py > 117 && py < 121)) {
            if (Math.abs(nx) < 0.78) {
              const m = cylMetalShade(nx, 0, 0.30);
              const ml = 14 + m.diffuse * 38 + m.specular * 20;
              r = ml * 0.94;
              g = ml * 0.97;
              b = ml * 1.05;
            }
          }
          const glassGlint = Math.exp(-(((nx + 0.62) / 0.17) ** 2)) * 18;
          r += glassGlint * 0.94;
          g += glassGlint * 0.97;
          b += glassGlint * 1.08;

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

  for (const dir of OUT_DIRS) {
    fs.writeFileSync(path.join(dir, 'shell_back_l.png'), shellBackPng);
    fs.writeFileSync(path.join(dir, 'shell_front_l.png'), shellFrontPng);
    fs.writeFileSync(path.join(dir, 'colon_shell_l.png'), colonShellPng);
  }
  console.log(`Built 5 BORDERLESS low-glare photorealistic IN-18 glass capsules (${TUBE_W}x${TUBE_H} & ${COLON_W}x${TUBE_H})`);
}

async function buildDialBackdropWithFiveRectWindows() {
  const S = SCREEN_S;
  const cx = S / 2;
  const cy = S / 2;

  // Crop dead ~22px black margin around the centered 1024x1024 dial artwork (outer ring ends at r=489..490)
  // so the machined outer bezel ring sits flush at r=226..227 on the 454x454 display.
  const { data } = await sharp(RAW_DIAL_SRC)
    .extract({ left: 22, top: 22, width: 980, height: 980 })
    .resize(S, S, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // 4x4 Bayer ordered dither matrix calibrated for 16-bit RGB565 (prevents banding & green cast on low-luminance sapphire gradient)
  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  const sheenCx = S * 0.22;
  const sheenCy = S * 0.12;
  const sheenRx = S * 0.68;
  const sheenRy = S * 0.58;

  // Calibrated single-pass AMOLED tone curve for opaque RGB565 (survives 5/6/5-bit quantization cleanly with visible micro-PCB traces & diffuse sapphire sheen while staying dark & low-APL)
  const outRgb = Buffer.alloc(S * S * 3);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = y * S + x;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > 227) continue;

      const edgeFade = dist > 225 ? Math.max(0, (227 - dist) / 2) : 1;

      // Precision-milled micro-PCB pockets hugging ALL 5 individual glass capsules tightly (zero giant black box, seamless dial bridges between every bulb!)
      let minCapD = 1e9;
      let capDot = 0;

      for (const tx of TUBE_XS) {
        const lx = x + 0.5 - tx;
        const ly = y + 0.5 - BLOCK_Y;
        const d = glassCapsuleSdf(lx, ly);
        if (d < minCapD) {
          minCapD = d;
          capDot = innerWallLight(glassCapsuleSdf, lx, ly);
        }
      }
      {
        const lx = x + 0.5 - COLON_X;
        const ly = y + 0.5 - BLOCK_Y;
        const d = colonGlassSdf(lx, ly);
        if (d < minCapD) {
          minCapD = d;
          capDot = innerWallLight(colonGlassSdf, lx, ly);
        }
      }

      // Inside any of the 5 glass capsule footprints -> pure #000000 recess (flush to glass contour, 0px black moat!)
      if (minCapD <= 0.1) {
        continue;
      }

      // Tight 2.8px contact ambient-occlusion lip where each glass bulb seats into the micro-PCB dial plate
      const pocketAo = 0.45 + 0.55 * smoothstep(0.1, 2.8, minCapD);
      // Gentle radial vignette keeps the machined outer ring crisp right up to the bezel edge
      const radialVignette = 1.0 - 0.16 * smoothstep(145, 226, dist);
      // Quiet stealth RGB565 curve: obsidian substrate (~5..10) + delicate micro-PCB traces (~20..42), clearly visible without distracting
      const lift = (v) => Math.pow(v / 255, 0.72) * 58;
      const gain = edgeFade * pocketAo * radialVignette;
      let r = lift(data[idx * 4]) * gain * 0.96;
      let g = lift(data[idx * 4 + 1]) * gain * 0.99;
      let b = lift(data[idx * 4 + 2]) * gain * 1.05;

      // Pre-baked diffuse cool-blue top-left sapphire sheen (at 22% 12%, zero runtime overdraw, RGB565-safe)
      const sDist = Math.hypot((x - sheenCx) / sheenRx, (y - sheenCy) / sheenRy);
      const sapphireRadial = Math.pow(Math.max(0, 1 - sDist), 1.85);
      const sapphireLift = (sapphireRadial * 16.5 + 1.6) * edgeFade * pocketAo;
      r += sapphireLift * 0.78;
      g += sapphireLift * 0.90;
      b += sapphireLift * 1.08;

      // Subtle micro-machined seating rim catchlight right on the dial pocket edge
      if (minCapD < 2.4) {
        const rimT = Math.exp(-(((minCapD - 0.95) / 0.55) ** 2));
        const catchLight = (4.5 + Math.max(0, -capDot) * 11.0) * rimT;
        r += catchLight * 0.92;
        g += catchLight * 0.96;
        b += catchLight * 1.06;
      }

      const bayer = (BAYER4[y & 3][x & 3] + 0.5) / 16 - 0.5;
      const dithScale = smoothstep(1.5, 10.0, Math.max(r, g, b));
      r += bayer * 7.5 * dithScale;
      g += bayer * 3.8 * dithScale;
      b += bayer * 7.5 * dithScale;

      outRgb[idx * 3] = Math.max(0, Math.min(62, Math.round(r)));
      outRgb[idx * 3 + 1] = Math.max(0, Math.min(62, Math.round(g)));
      outRgb[idx * 3 + 2] = Math.max(0, Math.min(64, Math.round(b)));
    }
  }

  const dialPng = await sharp(outRgb, { raw: { width: S, height: S, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toBuffer();

  for (const dir of OUT_DIRS) {
    fs.writeFileSync(path.join(dir, 'dial_bg_l.png'), dialPng);
  }
  console.log('Built RGB565-dithered sapphire-sheen opaque dial_bg_l.png (454x454 RGB)');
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

    const aodAlpha = rasterizeHollowGlyphAlpha(
      DIGIT_W,
      DIGIT_H,
      GLYPHS[d],
      AOD_OUTER_R,
      AOD_INNER_R,
      scale,
      4
    );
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

  console.log('Built wire_stack_l, active digits, smooth glows, hollow contour AOD digits & colon');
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
    const svgActive = fs.readFileSync(path.join(iconsDir, `${name}.svg`), 'utf8');
    const aodPath = path.join(iconsDir, `${name}_aod.svg`);
    const svgAod = fs.existsSync(aodPath)
      ? fs.readFileSync(aodPath, 'utf8')
      : svgActive.replace(/stroke-width="[^"]+"/, 'stroke-width="1.35"');

    // 1. Active peripheral slots 1-4: crisp 24x24 Garmin-style solid silhouettes
    const png24 = await rasterizeWhiteIconFromSvg(svgActive, 24);
    // 2. Active header slots: native 18x18 (zero runtime :transform)
    const png18 = await rasterizeWhiteIconFromSvg(svgActive, 18);
    // 3. AOD all slots: thin 1.35px stroke-only 20x20 outline (burn-in safe + zero runtime :transform)
    const pngAod = await rasterizeWhiteIconFromSvg(svgAod, 20);

    for (const dir of OUT_DIRS) {
      fs.writeFileSync(path.join(dir, `icon_${name}.png`), png24);
      fs.writeFileSync(path.join(dir, `icon_${name}_sm.png`), png18);
      fs.writeFileSync(path.join(dir, `icon_${name}_aod.png`), pngAod);
    }
  }
  console.log('Built 27 zero-transform pure-white icons (9x 24px Active solid, 9x 18px Header solid, 9x 20px thin AOD)');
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
    '<?xml version="1.0" encoding="utf-8"?>',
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
  console.log('ALL 64 GARMIN L v1.16 AUDITED & OPTIMIZED ASSETS REBUILT SUCCESSFULLY.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
