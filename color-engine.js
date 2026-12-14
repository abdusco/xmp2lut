// Color Transform & 3D LUT Engine for Lightroom XMP Presets

import { isIdentityCurve } from './xmp-parser.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Exact sRGB <-> Linear transfer functions
/**
 * Convert an sRGB component in [0, 1] to linear light using IEC 61966-2-1.
 * @param {number} c
 * @returns {number}
 */
function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * Convert a linear-light component in [0, 1] to sRGB gamma.
 * @param {number} c
 * @returns {number}
 */
function linearToSrgb(c) {
  if (c <= 0) return 0;
  if (c >= 1) return 1;
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

// Fritsch-Carlson monotone cubic Hermite spline -> 1024-entry 1D LUT
/**
 * Build a 1D LUT from `[x, y]` control points (0..255) using Fritsch-Carlson monotone cubic Hermite interpolation.
 * @param {Array<[number, number]> | null} points
 * @param {number} [resolution=1024]
 * @returns {Float32Array | null}
 */
export function buildCurveLUT(points, resolution = 1024) {
  if (!points || points.length < 2 || isIdentityCurve(points)) return null;

  // Normalize to [0, 1] and sort by x
  const pts = points
    .map(([x, y]) => [clamp01(x / 255), clamp01(y / 255)])
    .sort((a, b) => a[0] - b[0]);

  // Deduplicate identical x
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][0] > clean[clean.length - 1][0] + 1e-6) {
      clean.push(pts[i]);
    }
  }
  const n = clean.length;
  const xs = clean.map((p) => p[0]);
  const ys = clean.map((p) => p[1]);

  const d = new Array(n - 1);
  const dx = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xs[i + 1] - xs[i];
    d[i] = (ys[i + 1] - ys[i]) / dx[i];
  }

  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (d[i - 1] + d[i]) * 0.5;
    }
  }

  // Enforce monotonicity (Fritsch-Carlson)
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-8) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const t = 3 / h;
        m[i] = t * a * d[i];
        m[i + 1] = t * b * d[i];
      }
    }
  }

  const lut = new Float32Array(resolution);
  for (let i = 0; i < resolution; i++) {
    const x = i / (resolution - 1);
    if (x <= xs[0]) {
      lut[i] = ys[0];
      continue;
    }
    if (x >= xs[n - 1]) {
      lut[i] = ys[n - 1];
      continue;
    }
    // Find segment
    let seg = 0;
    while (seg < n - 2 && x > xs[seg + 1]) seg++;
    const h = dx[seg];
    const t = (x - xs[seg]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    lut[i] = clamp01(h00 * ys[seg] + h10 * h * m[seg] + h01 * ys[seg + 1] + h11 * h * m[seg + 1]);
  }
  return lut;
}

/**
 * Linearly sample a 1D curve LUT at normalized input `x` in [0, 1].
 * @param {Float32Array} lut
 * @param {number} x
 * @returns {number}
 */
function sampleCurveLUT(lut, x) {
  const pos = clamp01(x) * (lut.length - 1);
  const idx = Math.floor(pos);
  const frac = pos - idx;
  if (idx >= lut.length - 1) return lut[lut.length - 1];
  return lut[idx] * (1 - frac) + lut[idx + 1] * frac;
}

// Parametric Tone Curve 1D LUT
/**
 * Build a 1D LUT for Lightroom's 4-zone parametric tone curve (Shadows, Darks, Lights, Highlights).
 * @param {Record<string, number>} raw - Parsed raw CRS numeric attributes.
 * @param {number} [resolution=1024]
 * @returns {Float32Array | null}
 */
function buildParametricCurveLUT(raw, resolution = 1024) {
  const pShad = (raw.ParametricShadows || 0) / 100;
  const pDark = (raw.ParametricDarks || 0) / 100;
  const pLight = (raw.ParametricLights || 0) / 100;
  const pHigh = (raw.ParametricHighlights || 0) / 100;
  if (pShad === 0 && pDark === 0 && pLight === 0 && pHigh === 0) return null;

  const s1 = clamp01((raw.ParametricShadowSplit ?? 25) / 100);
  const s2 = clamp01((raw.ParametricMidtoneSplit ?? 50) / 100);
  const s3 = clamp01((raw.ParametricHighlightSplit ?? 75) / 100);

  const gauss = (x, center, width) => {
    const d = (x - center) / Math.max(width, 0.08);
    return Math.exp(-0.5 * d * d);
  };

  const lut = new Float32Array(resolution);
  for (let i = 0; i < resolution; i++) {
    const x = i / (resolution - 1);
    // Keep endpoints pinned smoothly (0 -> 0, 1 -> 1) via sin(pi*x) envelope
    const pin = Math.sin(Math.PI * x);
    const wShad = gauss(x, s1 * 0.5, s1 * 0.65) * pin;
    const wDark = gauss(x, (s1 + s2) * 0.5, (s2 - s1) * 0.75) * pin;
    const wLight = gauss(x, (s2 + s3) * 0.5, (s3 - s2) * 0.75) * pin;
    const wHigh = gauss(x, (s3 + 1) * 0.5, (1 - s3) * 0.65) * pin;

    const delta = (pShad * wShad + pDark * wDark + pLight * wLight + pHigh * wHigh) * 0.22;
    lut[i] = clamp01(x + delta);
  }
  return lut;
}

// RGB <-> HSL helpers (H in [0, 360), S, L in [0, 1])
/**
 * Convert sRGB [0, 1] to HSL (H in [0, 360), S and L in [0, 1]).
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @returns {[number, number, number]}
 */
function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  const d = max - min;
  if (d < 1e-6) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

/**
 * Convert HSL (H in degrees, S and L in [0, 1]) back to sRGB [0, 1].
 * @param {number} h
 * @param {number} s
 * @param {number} l
 * @returns {[number, number, number]}
 */
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  if (s <= 1e-6) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hk = h / 360;
  const hue2rgb = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [hue2rgb(hk + 1 / 3), hue2rgb(hk), hue2rgb(hk - 1 / 3)];
}

// Hue centers for Lightroom's 8 HSL channels
const HUE_CENTERS = [0, 30, 60, 120, 180, 240, 275, 315];

/**
 * Compute smooth raised-cosine weights across Lightroom's 8 HSL hue bands for hue `h` (0..360).
 * @param {number} h
 * @returns {Float32Array}
 */
function hueWeights(h) {
  // Smooth raised-cosine weights between adjacent centers so sum = 1
  const w = new Float32Array(8);
  h = ((h % 360) + 360) % 360;
  for (let i = 0; i < 8; i++) {
    const c0 = HUE_CENTERS[i];
    const c1 = i < 7 ? HUE_CENTERS[i + 1] : 360;
    if (h >= c0 && h <= c1) {
      const t = (h - c0) / (c1 - c0);
      const smooth = 0.5 - 0.5 * Math.cos(Math.PI * t);
      w[i] = 1 - smooth;
      w[(i + 1) % 8] = smooth;
      break;
    }
  }
  return w;
}

// Compile a preset into a fast point-wise RGB transform function f(r, g, b) -> [r', g', b']
/**
 * Compile a parsed XMP preset into a point-wise RGB color transform function.
 * @param {ReturnType<import('./xmp-parser.js').parseXmp>} preset
 * @param {number} [amount=1.0] - Blend strength in [0, 1].
 * @returns {(r: number, g: number, b: number) => [number, number, number]}
 */
export function compilePresetTransform(preset, amount = 1.0) {
  const raw = preset.raw || {};

  // Precompute curve 1D LUTs
  const paramCurve = buildParametricCurveLUT(raw);
  const rgbCurve = buildCurveLUT(preset.curves?.rgb);
  const rCurve = buildCurveLUT(preset.curves?.red);
  const gCurve = buildCurveLUT(preset.curves?.green);
  const bCurve = buildCurveLUT(preset.curves?.blue);

  // Basic scalars
  const exposureMul = Math.pow(2, raw.Exposure2012 || 0);
  const tempShift = (raw.IncrementalTemperature || 0) / 100;
  const tintShift = (raw.IncrementalTint || 0) / 100;
  const contrast = (raw.Contrast2012 || 0) / 100;
  const highlights = (raw.Highlights2012 || 0) / 100;
  const shadows = (raw.Shadows2012 || 0) / 100;
  const whites = (raw.Whites2012 || 0) / 100;
  const blacks = (raw.Blacks2012 || 0) / 100;
  const vibrance = (raw.Vibrance || 0) / 100;
  const saturation = (raw.Saturation || 0) / 100;
  const bw = Boolean(raw.ConvertToGrayscale);

  // Camera Calibration
  const calShadowTint = (raw.ShadowTint || 0) / 100;
  const calRH = (raw.RedHue || 0) / 100;
  const calRS = (raw.RedSaturation || 0) / 100;
  const calGH = (raw.GreenHue || 0) / 100;
  const calGS = (raw.GreenSaturation || 0) / 100;
  const calBH = (raw.BlueHue || 0) / 100;
  const calBS = (raw.BlueSaturation || 0) / 100;
  const hasCal = calShadowTint || calRH || calRS || calGH || calGS || calBH || calBS;

  // HSL arrays
  const chNames = ['Red', 'Orange', 'Yellow', 'Green', 'Aqua', 'Blue', 'Purple', 'Magenta'];
  const hslH = chNames.map((c) => (raw[`HueAdjustment${c}`] || 0) / 100);
  const hslS = chNames.map((c) => (raw[`SaturationAdjustment${c}`] || 0) / 100);
  const hslL = chNames.map((c) => (raw[`LuminanceAdjustment${c}`] || 0) / 100);
  const hasHsl = hslH.some(Boolean) || hslS.some(Boolean) || hslL.some(Boolean);

  // Split Toning & Color Grading
  const stShadHue = raw.SplitToningShadowHue || 0;
  const stShadSat = (raw.SplitToningShadowSaturation || 0) / 100;
  const stHighHue = raw.SplitToningHighlightHue || 0;
  const stHighSat = (raw.SplitToningHighlightSaturation || 0) / 100;
  const stBal = (raw.SplitToningBalance || 0) / 100;

  const cgMidHue = raw.ColorGradeMidtoneHue || 0;
  const cgMidSat = (raw.ColorGradeMidtoneSat || 0) / 100;
  const cgGlobHue = raw.ColorGradeGlobalHue || 0;
  const cgGlobSat = (raw.ColorGradeGlobalSat || 0) / 100;

  const cgShadLum = (raw.ColorGradeShadowLum || 0) / 100;
  const cgMidLum = (raw.ColorGradeMidtoneLum || 0) / 100;
  const cgHighLum = (raw.ColorGradeHighlightLum || 0) / 100;
  const cgGlobLum = (raw.ColorGradeGlobalLum || 0) / 100;
  const cgBlend = (raw.ColorGradeBlending ?? 50) / 100;

  const hasGrading =
    stShadSat || stHighSat || cgMidSat || cgGlobSat ||
    cgShadLum || cgMidLum || cgHighLum || cgGlobLum;

  // Precompute tint colors for grading (pure hue at S=1, L=0.5)
  const shadColor = stShadSat ? hslToRgb(stShadHue, 1, 0.5) : null;
  const midColor = cgMidSat ? hslToRgb(cgMidHue, 1, 0.5) : null;
  const highColor = stHighSat ? hslToRgb(stHighHue, 1, 0.5) : null;
  const globColor = cgGlobSat ? hslToRgb(cgGlobHue, 1, 0.5) : null;

  return function transform(r0, g0, b0) {
    let r = r0;
    let g = g0;
    let b = b0;

    // 1. Linear-space operations: Exposure, White Balance, Camera Calibration
    if (exposureMul !== 1 || tempShift || tintShift || hasCal) {
      let lr = srgbToLinear(r);
      let lg = srgbToLinear(g);
      let lb = srgbToLinear(b);

      if (exposureMul !== 1) {
        lr *= exposureMul;
        lg *= exposureMul;
        lb *= exposureMul;
      }

      if (tempShift || tintShift) {
        lr *= 1 + tempShift * 0.25 + tintShift * 0.08;
        lg *= 1 - tintShift * 0.16;
        lb *= 1 - tempShift * 0.25 + tintShift * 0.08;
      }

      if (hasCal) {
        // Primary hue rotation & saturation in linear RGB
        // Positive RedHue shifts red toward yellow/green; negative toward magenta/blue
        const rr = 1 - Math.abs(calRH) * 0.12;
        const rg = calRH > 0 ? calRH * 0.22 : 0;
        const rb = calRH < 0 ? -calRH * 0.18 : 0;

        const gr = calGH < 0 ? -calGH * 0.22 : 0;
        const gg = 1 - Math.abs(calGH) * 0.10;
        const gb = calGH > 0 ? calGH * 0.22 : 0;

        const br = calBH > 0 ? calBH * 0.20 : 0;
        const bg = calBH < 0 ? -calBH * 0.22 : 0;
        const bb = 1 - Math.abs(calBH) * 0.12;

        let nr = lr * rr + lg * gr + lb * br;
        let ng = lr * rg + lg * gg + lb * bg;
        let nb = lr * rb + lg * gb + lb * bb;

        // Primary saturation (scaled by each channel's dominance)
        if (calRS || calGS || calBS) {
          const lum = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
          const sum = nr + ng + nb + 1e-6;
          const satGain = 1 + (calRS * (nr / sum) + calGS * (ng / sum) + calBS * (nb / sum)) * 0.55;
          nr = lum + (nr - lum) * satGain;
          ng = lum + (ng - lum) * satGain;
          nb = lum + (nb - lum) * satGain;
        }

        // Shadow tint (green <-> magenta in shadows)
        if (calShadowTint) {
          const lum = clamp01(0.2126 * nr + 0.7152 * ng + 0.0722 * nb);
          const sw = Math.pow(1 - lum, 2.5) * 0.06 * calShadowTint;
          nr += sw;
          ng -= sw * 1.2;
          nb += sw;
        }

        lr = nr;
        lg = ng;
        lb = nb;
      }

      r = linearToSrgb(clamp01(lr));
      g = linearToSrgb(clamp01(lg));
      b = linearToSrgb(clamp01(lb));
    }

    // 2. Basic Tone (Highlights, Shadows, Whites, Blacks, Contrast) in perceptual sRGB
    if (blacks || whites || shadows || highlights || contrast) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      let delta = 0;

      if (blacks) {
        const w = Math.pow(1 - lum, 2.8);
        delta += blacks * 0.18 * w;
      }
      if (whites) {
        const w = Math.pow(lum, 2.8);
        delta += whites * 0.18 * w;
      }
      if (shadows) {
        // Targets dark-midtones while gently lifting deep shadows
        const w = Math.pow(1 - lum, 1.8) * (0.25 + 1.6 * lum);
        delta += shadows * 0.24 * w;
      }
      if (highlights) {
        // Targets bright-midtones while compressing highlights smoothly
        const w = Math.pow(lum, 1.8) * (0.25 + 1.6 * (1 - lum));
        delta += highlights * 0.24 * w;
      }

      if (delta !== 0) {
        // Apply luminance-guided offset so hue stays clean
        r = clamp01(r + delta);
        g = clamp01(g + delta);
        b = clamp01(b + delta);
      }

      if (contrast) {
        // Smooth S-curve around 0.5
        const applyContrast = (c) => {
          const s = c - 0.5;
          const curve = c + contrast * 0.26 * Math.sin(Math.PI * 2 * (c - 0.5)) * -0.5;
          // Combine gentle slope + smooth sine S-curve
          const sloped = 0.5 + s * (1 + contrast * 0.35);
          return clamp01(sloped * 0.65 + curve * 0.35);
        };
        r = applyContrast(r);
        g = applyContrast(g);
        b = applyContrast(b);
      }
    }

    // 3. Parametric Tone Curve
    if (paramCurve) {
      r = sampleCurveLUT(paramCurve, r);
      g = sampleCurveLUT(paramCurve, g);
      b = sampleCurveLUT(paramCurve, b);
    }

    // 4. Point Tone Curves (Master RGB, then R/G/B)
    if (rgbCurve) {
      r = sampleCurveLUT(rgbCurve, r);
      g = sampleCurveLUT(rgbCurve, g);
      b = sampleCurveLUT(rgbCurve, b);
    }
    if (rCurve) r = sampleCurveLUT(rCurve, r);
    if (gCurve) g = sampleCurveLUT(gCurve, g);
    if (bCurve) b = sampleCurveLUT(bCurve, b);

    // 5. HSL / Color Mixer
    if (hasHsl) {
      let [h, s, l] = rgbToHsl(r, g, b);
      if (s > 1e-4) {
        const w = hueWeights(h);
        let dh = 0, ds = 0, dl = 0;
        for (let i = 0; i < 8; i++) {
          if (w[i] > 0) {
            dh += w[i] * hslH[i];
            ds += w[i] * hslS[i];
            dl += w[i] * hslL[i];
          }
        }
        // Hue shift: ±30° at ±100
        h = (h + dh * 30 + 360) % 360;
        // Saturation adjustment
        s = clamp01(ds >= 0 ? s + (1 - s) * s * ds * 1.15 : s * (1 + ds));
        // Luminance adjustment (weighted by chroma so neutrals are untouched)
        const chromaWeight = Math.min(1, s * 1.6) * (1 - Math.abs(2 * l - 1) * 0.65);
        l = clamp01(l + dl * 0.28 * chromaWeight);

        [r, g, b] = hslToRgb(h, s, l);
      }
    }

    // 6. Split Toning & Color Grading
    if (hasGrading) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const mid = clamp01(0.5 - stBal * 0.25);
      const spread = 0.18 + cgBlend * 0.45;

      const wShad = clamp01(1 - (lum - (mid - spread)) / (2 * spread));
      const wHigh = clamp01((lum - (mid - spread)) / (2 * spread));
      const smoothShad = wShad * wShad * (3 - 2 * wShad);
      const smoothHigh = wHigh * wHigh * (3 - 2 * wHigh);
      const smoothMid = 4 * smoothShad * smoothHigh;

      // Soft tint helper: shifts RGB toward tint color proportional to strength & tonal weight
      const applyTint = (tintRgb, sat, weight) => {
        const str = sat * weight * 0.36;
        // Preserve luminance while adding chroma tint
        r = clamp01(r + (tintRgb[0] - 0.5) * str);
        g = clamp01(g + (tintRgb[1] - 0.5) * str);
        b = clamp01(b + (tintRgb[2] - 0.5) * str);
      };

      if (shadColor) applyTint(shadColor, stShadSat, smoothShad);
      if (midColor) applyTint(midColor, cgMidSat, smoothMid);
      if (highColor) applyTint(highColor, stHighSat, smoothHigh);
      if (globColor) applyTint(globColor, cgGlobSat, 1.0);

      // Color Grading Luminance offsets
      const lumDelta =
        (cgShadLum * smoothShad + cgMidLum * smoothMid + cgHighLum * smoothHigh + cgGlobLum) * 0.15;
      if (lumDelta !== 0) {
        r = clamp01(r + lumDelta);
        g = clamp01(g + lumDelta);
        b = clamp01(b + lumDelta);
      }
    }

    // 7. Vibrance, Saturation & B&W
    if (bw) {
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = g = b = gray;
    } else if (vibrance || saturation) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const curSat = maxC > 1e-5 ? (maxC - minC) / maxC : 0;

      let gain = 1;
      if (vibrance) {
        // Skin-tone protection (orange/red-orange around 15°-45°)
        const skinProtect = r > g && g > b ? 0.65 : 1.0;
        gain *= 1 + vibrance * (1 - curSat) * 0.75 * skinProtect;
      }
      if (saturation) {
        gain *= 1 + saturation;
      }
      r = clamp01(lum + (r - lum) * gain);
      g = clamp01(lum + (g - lum) * gain);
      b = clamp01(lum + (b - lum) * gain);
    }

    // 8. Blend by Amount
    if (amount < 0.999) {
      r = r0 + (r - r0) * amount;
      g = g0 + (g - g0) * amount;
      b = b0 + (b - b0) * amount;
    }

    return [clamp01(r), clamp01(g), clamp01(b)];
  };
}

// Generate flat Float32Array of size N*N*N*3 (R fastest, then G, then B — Adobe .cube order)
/**
 * Sample a preset transform on a uniform `size × size × size` 3D grid in Adobe `.cube` order (R fastest, then G, then B).
 * @param {ReturnType<import('./xmp-parser.js').parseXmp>} preset
 * @param {number} [size=33] - Grid dimension (e.g. 17, 33, 65).
 * @param {number} [amount=1.0] - Blend strength in [0, 1].
 * @returns {{size: number, data: Float32Array}}
 */
export function generate3DLUT(preset, size = 33, amount = 1.0) {
  const fn = compilePresetTransform(preset, amount);
  const data = new Float32Array(size * size * size * 3);
  const inv = 1 / (size - 1);
  let ptr = 0;

  for (let b = 0; b < size; b++) {
    const bf = b * inv;
    for (let g = 0; g < size; g++) {
      const gf = g * inv;
      for (let r = 0; r < size; r++) {
        const rf = r * inv;
        const [ro, go, bo] = fn(rf, gf, bf);
        data[ptr++] = ro;
        data[ptr++] = go;
        data[ptr++] = bo;
      }
    }
  }
  return { size, data };
}

// Apply a generated 3D LUT to an ImageData buffer using trilinear interpolation (for exact preview!)
/**
 * Apply a 3D LUT to an ImageData buffer using trilinear interpolation.
 * @param {ImageData} srcImageData
 * @param {{size: number, data: Float32Array}} lutObj
 * @returns {ImageData}
 */
export function applyLUTToImageData(srcImageData, lutObj) {
  const { size, data: lut } = lutObj;
  const maxIdx = size - 1;
  const src = srcImageData.data;
  const out = new ImageData(srcImageData.width, srcImageData.height);
  const dst = out.data;

  const strideG = size * 3;
  const strideB = size * size * 3;

  for (let i = 0; i < src.length; i += 4) {
    const rf = (src[i] / 255) * maxIdx;
    const gf = (src[i + 1] / 255) * maxIdx;
    const bf = (src[i + 2] / 255) * maxIdx;

    const r0 = Math.min(maxIdx - 1, rf | 0);
    const g0 = Math.min(maxIdx - 1, gf | 0);
    const b0 = Math.min(maxIdx - 1, bf | 0);

    const dr = rf - r0;
    const dg = gf - g0;
    const db = bf - b0;

    const base = b0 * strideB + g0 * strideG + r0 * 3;
    const c000 = base;
    const c100 = base + 3;
    const c010 = base + strideG;
    const c110 = base + strideG + 3;
    const c001 = base + strideB;
    const c101 = base + strideB + 3;
    const c011 = base + strideB + strideG;
    const c111 = base + strideB + strideG + 3;

    for (let ch = 0; ch < 3; ch++) {
      const c00 = lut[c000 + ch] + (lut[c100 + ch] - lut[c000 + ch]) * dr;
      const c10 = lut[c010 + ch] + (lut[c110 + ch] - lut[c010 + ch]) * dr;
      const c01 = lut[c001 + ch] + (lut[c101 + ch] - lut[c001 + ch]) * dr;
      const c11 = lut[c011 + ch] + (lut[c111 + ch] - lut[c011 + ch]) * dr;

      const c0 = c00 + (c10 - c00) * dg;
      const c1 = c01 + (c11 - c01) * dg;
      const val = c0 + (c1 - c0) * db;
      dst[i + ch] = Math.round(clamp01(val) * 255);
    }
    dst[i + 3] = src[i + 3];
  }

  return out;
}
