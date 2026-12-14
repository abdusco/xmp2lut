// XMP Preset Parser & Settings Metadata Catalog

export const CRS_NS = 'http://ns.adobe.com/camera-raw-settings/1.0/';
export const RDF_NS = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';

export const HSL_CHANNELS = [
  { key: 'Red', label: 'Red', hue: 0, color: '#ef4444' },
  { key: 'Orange', label: 'Orange', hue: 30, color: '#f97316' },
  { key: 'Yellow', label: 'Yellow', hue: 60, color: '#eab308' },
  { key: 'Green', label: 'Green', hue: 120, color: '#22c55e' },
  { key: 'Aqua', label: 'Aqua', hue: 180, color: '#06b6d4' },
  { key: 'Blue', label: 'Blue', hue: 240, color: '#3b82f6' },
  { key: 'Purple', label: 'Purple', hue: 275, color: '#a855f7' },
  { key: 'Magenta', label: 'Magenta', hue: 315, color: '#ec4899' }
];

// Schema for every setting we inspect & display
export const SETTING_DEFS = [
  // Basic — Translatable
  { key: 'Exposure2012', label: 'Exposure', panel: 'Basic', def: 0, translatable: true, format: 'float2' },
  { key: 'Contrast2012', label: 'Contrast', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'Highlights2012', label: 'Highlights', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'Shadows2012', label: 'Shadows', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'Whites2012', label: 'Whites', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'Blacks2012', label: 'Blacks', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'IncrementalTemperature', label: 'Temp (Rel)', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'IncrementalTint', label: 'Tint (Rel)', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'Vibrance', label: 'Vibrance', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'Saturation', label: 'Saturation', panel: 'Basic', def: 0, translatable: true, format: 'signed' },
  { key: 'ConvertToGrayscale', label: 'Black & White', panel: 'Basic', def: false, translatable: true, format: 'bool' },

  // Parametric Tone Curve — Translatable
  { key: 'ParametricHighlights', label: 'Highlights', panel: 'Parametric Curve', def: 0, translatable: true, format: 'signed' },
  { key: 'ParametricLights', label: 'Lights', panel: 'Parametric Curve', def: 0, translatable: true, format: 'signed' },
  { key: 'ParametricDarks', label: 'Darks', panel: 'Parametric Curve', def: 0, translatable: true, format: 'signed' },
  { key: 'ParametricShadows', label: 'Shadows', panel: 'Parametric Curve', def: 0, translatable: true, format: 'signed' },
  { key: 'ParametricShadowSplit', label: 'Shadow Split', panel: 'Parametric Curve', def: 25, translatable: true, format: 'int' },
  { key: 'ParametricMidtoneSplit', label: 'Midtone Split', panel: 'Parametric Curve', def: 50, translatable: true, format: 'int' },
  { key: 'ParametricHighlightSplit', label: 'Highlight Split', panel: 'Parametric Curve', def: 75, translatable: true, format: 'int' },

  // HSL — Translatable
  ...HSL_CHANNELS.map(c => ({ key: `HueAdjustment${c.key}`, label: `${c.label} Hue`, panel: 'HSL / Color Mixer', sub: 'Hue', color: c.color, def: 0, translatable: true, format: 'signed' })),
  ...HSL_CHANNELS.map(c => ({ key: `SaturationAdjustment${c.key}`, label: `${c.label} Sat`, panel: 'HSL / Color Mixer', sub: 'Saturation', color: c.color, def: 0, translatable: true, format: 'signed' })),
  ...HSL_CHANNELS.map(c => ({ key: `LuminanceAdjustment${c.key}`, label: `${c.label} Lum`, panel: 'HSL / Color Mixer', sub: 'Luminance', color: c.color, def: 0, translatable: true, format: 'signed' })),

  // Split Toning & Color Grading — Translatable
  { key: 'SplitToningShadowHue', label: 'Shadow Hue', panel: 'Color Grading', def: 0, translatable: true, format: 'deg' },
  { key: 'SplitToningShadowSaturation', label: 'Shadow Sat', panel: 'Color Grading', def: 0, translatable: true, format: 'int' },
  { key: 'ColorGradeShadowLum', label: 'Shadow Lum', panel: 'Color Grading', def: 0, translatable: true, format: 'signed' },
  { key: 'ColorGradeMidtoneHue', label: 'Midtone Hue', panel: 'Color Grading', def: 0, translatable: true, format: 'deg' },
  { key: 'ColorGradeMidtoneSat', label: 'Midtone Sat', panel: 'Color Grading', def: 0, translatable: true, format: 'int' },
  { key: 'ColorGradeMidtoneLum', label: 'Midtone Lum', panel: 'Color Grading', def: 0, translatable: true, format: 'signed' },
  { key: 'SplitToningHighlightHue', label: 'Highlight Hue', panel: 'Color Grading', def: 0, translatable: true, format: 'deg' },
  { key: 'SplitToningHighlightSaturation', label: 'Highlight Sat', panel: 'Color Grading', def: 0, translatable: true, format: 'int' },
  { key: 'ColorGradeHighlightLum', label: 'Highlight Lum', panel: 'Color Grading', def: 0, translatable: true, format: 'signed' },
  { key: 'ColorGradeGlobalHue', label: 'Global Hue', panel: 'Color Grading', def: 0, translatable: true, format: 'deg' },
  { key: 'ColorGradeGlobalSat', label: 'Global Sat', panel: 'Color Grading', def: 0, translatable: true, format: 'int' },
  { key: 'ColorGradeGlobalLum', label: 'Global Lum', panel: 'Color Grading', def: 0, translatable: true, format: 'signed' },
  { key: 'SplitToningBalance', label: 'Balance', panel: 'Color Grading', def: 0, translatable: true, format: 'signed' },
  { key: 'ColorGradeBlending', label: 'Blending', panel: 'Color Grading', def: 50, translatable: true, format: 'int' },

  // Calibration — Translatable
  { key: 'ShadowTint', label: 'Shadow Tint', panel: 'Calibration', def: 0, translatable: true, format: 'signed' },
  { key: 'RedHue', label: 'Red Primary Hue', panel: 'Calibration', def: 0, translatable: true, format: 'signed' },
  { key: 'RedSaturation', label: 'Red Primary Sat', panel: 'Calibration', def: 0, translatable: true, format: 'signed' },
  { key: 'GreenHue', label: 'Green Primary Hue', panel: 'Calibration', def: 0, translatable: true, format: 'signed' },
  { key: 'GreenSaturation', label: 'Green Primary Sat', panel: 'Calibration', def: 0, translatable: true, format: 'signed' },
  { key: 'BlueHue', label: 'Blue Primary Hue', panel: 'Calibration', def: 0, translatable: true, format: 'signed' },
  { key: 'BlueSaturation', label: 'Blue Primary Sat', panel: 'Calibration', def: 0, translatable: true, format: 'signed' },

  // NON-TRANSLATABLE — Spatial Presence
  { key: 'Texture', label: 'Texture', panel: 'Spatial & Detail (Skipped)', def: 0, translatable: false, reason: 'Spatial frequency filter', format: 'signed' },
  { key: 'Clarity2012', label: 'Clarity', panel: 'Spatial & Detail (Skipped)', def: 0, translatable: false, reason: 'Local midtone contrast (spatial)', format: 'signed' },
  { key: 'Dehaze', label: 'Dehaze', panel: 'Spatial & Detail (Skipped)', def: 0, translatable: false, reason: 'Spatial atmospheric transmission map', format: 'signed' },

  // NON-TRANSLATABLE — Sharpening & Noise Reduction
  { key: 'Sharpness', label: 'Sharpening', panel: 'Spatial & Detail (Skipped)', def: 0, translatable: false, reason: 'Spatial convolution', format: 'int' },
  { key: 'SharpenRadius', label: 'Sharpen Radius', panel: 'Spatial & Detail (Skipped)', def: 1.0, translatable: false, reason: 'Spatial convolution', format: 'float1' },
  { key: 'SharpenDetail', label: 'Sharpen Detail', panel: 'Spatial & Detail (Skipped)', def: 25, translatable: false, reason: 'Spatial convolution', format: 'int' },
  { key: 'SharpenEdgeMasking', label: 'Sharpen Masking', panel: 'Spatial & Detail (Skipped)', def: 0, translatable: false, reason: 'Spatial edge detection', format: 'int' },
  { key: 'LuminanceSmoothing', label: 'Luminance NR', panel: 'Spatial & Detail (Skipped)', def: 0, translatable: false, reason: 'Spatial denoising', format: 'int' },
  { key: 'ColorNoiseReduction', label: 'Color NR', panel: 'Spatial & Detail (Skipped)', def: 0, translatable: false, reason: 'Spatial chroma denoising', format: 'int' },

  // NON-TRANSLATABLE — Effects (Grain & Vignette)
  { key: 'GrainAmount', label: 'Grain Amount', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Procedural noise', format: 'int' },
  { key: 'GrainSize', label: 'Grain Size', panel: 'Effects & Optics (Skipped)', def: 25, translatable: false, reason: 'Procedural noise', format: 'int' },
  { key: 'GrainFrequency', label: 'Grain Roughness', panel: 'Effects & Optics (Skipped)', def: 50, translatable: false, reason: 'Procedural noise', format: 'int' },
  { key: 'PostCropVignetteAmount', label: 'Vignette', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Position-dependent radial falloff', format: 'signed' },
  { key: 'VignetteAmount', label: 'Lens Vignette', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Position-dependent radial falloff', format: 'signed' },

  // NON-TRANSLATABLE — Optics & Lens
  { key: 'LensProfileEnable', label: 'Lens Profile', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Geometric lens correction', format: 'boolInt' },
  { key: 'AutoLateralCA', label: 'Remove Chromatic Aberration', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Spatial CA removal', format: 'boolInt' },
  { key: 'DefringePurpleAmount', label: 'Defringe Purple', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Spatial edge defringe', format: 'int' },
  { key: 'DefringeGreenAmount', label: 'Defringe Green', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Spatial edge defringe', format: 'int' },
  { key: 'LensManualDistortionAmount', label: 'Distortion', panel: 'Effects & Optics (Skipped)', def: 0, translatable: false, reason: 'Geometric warp', format: 'signed' }
];

/**
 * Format a parsed Lightroom setting value for display (e.g. "+9", "-72", "275°", "On").
 * @param {number|boolean|string} val
 * @param {'signed'|'float2'|'float1'|'deg'|'bool'|'boolInt'|'int'} fmt
 * @returns {string}
 */
export function formatSettingValue(val, fmt) {
  if (val === undefined || val === null) return '';
  switch (fmt) {
    case 'signed': {
      const n = Math.round(Number(val));
      return n > 0 ? `+${n}` : `${n}`;
    }
    case 'float2': {
      const n = Number(val);
      return n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2);
    }
    case 'float1':
      return Number(val).toFixed(1);
    case 'deg':
      return `${Math.round(Number(val))}°`;
    case 'bool':
      return val ? 'On' : 'Off';
    case 'boolInt':
      return Number(val) ? 'On' : 'Off';
    default:
      return `${Math.round(Number(val))}`;
  }
}

/**
 * Parse a `crs:ToneCurvePV2012*` `<rdf:Seq>` element into `[x, y]` control point pairs (0..255).
 * @param {Element} desc - Primary `rdf:Description` element.
 * @param {string} tagName - Local CRS tag name (e.g. "ToneCurvePV2012").
 * @returns {Array<[number, number]> | null}
 */
function parseCurveSeq(desc, tagName) {
  const el = desc.getElementsByTagNameNS(CRS_NS, tagName)[0];
  if (!el) return null;
  const items = el.getElementsByTagNameNS(RDF_NS, 'li');
  const pts = [];
  for (let i = 0; i < items.length; i++) {
    const text = (items[i].textContent || '').trim();
    const parts = text.split(',').map((s) => Number(s.trim()));
    if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
      pts.push([parts[0], parts[1]]);
    }
  }
  return pts.length >= 2 ? pts : null;
}

/**
 * Check whether a tone curve is effectively linear (identity y = x).
 * @param {Array<[number, number]> | null} pts
 * @returns {boolean}
 */
export function isIdentityCurve(pts) {
  if (!pts || pts.length === 0) return true;
  if (pts.length === 2 && pts[0][0] === 0 && pts[0][1] === 0 && pts[1][0] === 255 && pts[1][1] === 255) {
    return true;
  }
  return pts.every(([x, y]) => Math.abs(x - y) < 0.01);
}

/**
 * Read the default text from an `<rdf:Alt><rdf:li>` child element.
 * @param {Element} desc
 * @param {string} tagName
 * @returns {string}
 */
function getAltText(desc, tagName) {
  const el = desc.getElementsByTagNameNS(CRS_NS, tagName)[0];
  if (!el) return '';
  const li = el.getElementsByTagNameNS(RDF_NS, 'li')[0];
  return li ? (li.textContent || '').trim() : '';
}

/**
 * Parse an Adobe Lightroom / Camera Raw `.xmp` preset XML string into structured settings and curves.
 * @param {string} xmlString - Raw XMP XML content.
 * @param {string} [fallbackName='Untitled Preset'] - Name used if `crs:Name` is empty.
 * @returns {{
 *   name: string,
 *   group: string,
 *   version: string,
 *   processVersion: string,
 *   raw: Record<string, number|boolean>,
 *   curves: {rgb: Array<[number, number]>|null, red: Array<[number, number]>|null, green: Array<[number, number]>|null, blue: Array<[number, number]>|null},
 *   activeCurves: Array<{key: string, label: string, points: Array<[number, number]>}>,
 *   settings: Array<object>,
 *   activeTranslatedCount: number,
 *   activeSkippedCount: number
 * }}
 */
export function parseXmp(xmlString, fallbackName = 'Untitled Preset') {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error('Invalid XMP XML: ' + parseErr.textContent.slice(0, 120));
  }

  // Primary rdf:Description is the first one directly under rdf:RDF
  const rdf = doc.getElementsByTagNameNS(RDF_NS, 'RDF')[0];
  const desc = rdf ? rdf.getElementsByTagNameNS(RDF_NS, 'Description')[0] : doc.getElementsByTagNameNS(RDF_NS, 'Description')[0];
  if (!desc) {
    throw new Error('No rdf:Description element found in XMP.');
  }

  const getAttr = (name) => {
    const v = desc.getAttributeNS(CRS_NS, name);
    return v !== null ? v : desc.getAttribute(`crs:${name}`);
  };

  const name = getAltText(desc, 'Name') || fallbackName.replace(/\.xmp$/i, '');
  const group = getAltText(desc, 'Group') || '';
  const version = getAttr('Version') || '';
  const processVersion = getAttr('ProcessVersion') || '';

  // Collect numeric/boolean settings
  const raw = {};
  const settings = [];

  for (const def of SETTING_DEFS) {
    const attrVal = getAttr(def.key);
    if (attrVal === null || attrVal === '') continue;

    let parsed;
    if (def.format === 'bool') {
      parsed = attrVal.toLowerCase() === 'true';
    } else {
      parsed = Number(attrVal);
      if (Number.isNaN(parsed)) continue;
    }

    raw[def.key] = parsed;

    // Special case: don't flag Hue as active if corresponding Saturation is 0
    let isDefault = parsed === def.def;
    if (typeof parsed === 'number' && typeof def.def === 'number') {
      isDefault = Math.abs(parsed - def.def) < 1e-4;
    }

    settings.push({
      ...def,
      value: parsed,
      formatted: formatSettingValue(parsed, def.format),
      isActive: !isDefault
    });
  }

  // Refine Color Grading Hue activity: if Sat == 0, Hue alone does nothing
  const hueSatPairs = [
    ['SplitToningShadowHue', 'SplitToningShadowSaturation'],
    ['SplitToningHighlightHue', 'SplitToningHighlightSaturation'],
    ['ColorGradeMidtoneHue', 'ColorGradeMidtoneSat'],
    ['ColorGradeGlobalHue', 'ColorGradeGlobalSat']
  ];
  for (const [hueKey, satKey] of hueSatPairs) {
    if ((raw[satKey] || 0) === 0) {
      const h = settings.find((s) => s.key === hueKey);
      if (h) h.isActive = false;
    }
  }
  // If Balance is set but both Shadow & Highlight Sat are 0, mark inactive
  if ((raw.SplitToningShadowSaturation || 0) === 0 && (raw.SplitToningHighlightSaturation || 0) === 0) {
    const bal = settings.find((s) => s.key === 'SplitToningBalance');
    if (bal) bal.isActive = false;
  }
  // If GrainAmount is 0, GrainSize/Frequency are inactive
  if (!raw.GrainAmount) {
    for (const k of ['GrainSize', 'GrainFrequency']) {
      const g = settings.find((s) => s.key === k);
      if (g) g.isActive = false;
    }
  }
  // If Sharpness is 0, SharpenRadius/Detail/Masking are inactive
  if (!raw.Sharpness) {
    for (const k of ['SharpenRadius', 'SharpenDetail', 'SharpenEdgeMasking']) {
      const s = settings.find((x) => x.key === k);
      if (s) s.isActive = false;
    }
  }

  // Curves
  const curves = {
    rgb: parseCurveSeq(desc, 'ToneCurvePV2012'),
    red: parseCurveSeq(desc, 'ToneCurvePV2012Red'),
    green: parseCurveSeq(desc, 'ToneCurvePV2012Green'),
    blue: parseCurveSeq(desc, 'ToneCurvePV2012Blue')
  };

  const activeCurves = [];
  if (curves.rgb && !isIdentityCurve(curves.rgb)) activeCurves.push({ key: 'rgb', label: 'RGB Point Curve', points: curves.rgb });
  if (curves.red && !isIdentityCurve(curves.red)) activeCurves.push({ key: 'red', label: 'Red Curve', points: curves.red });
  if (curves.green && !isIdentityCurve(curves.green)) activeCurves.push({ key: 'green', label: 'Green Curve', points: curves.green });
  if (curves.blue && !isIdentityCurve(curves.blue)) activeCurves.push({ key: 'blue', label: 'Blue Curve', points: curves.blue });

  // Non-translatable structured features: Look / Profile / Masks / PointColors
  const specialSkipped = [];

  const lookEl = desc.getElementsByTagNameNS(CRS_NS, 'Look')[0];
  if (lookEl) {
    const lookDesc = lookEl.getElementsByTagNameNS(RDF_NS, 'Description')[0];
    if (lookDesc) {
      const lookName = lookDesc.getAttributeNS(CRS_NS, 'Name') || lookDesc.getAttribute('crs:Name') || 'Unknown Look';
      const lookAmt = lookDesc.getAttributeNS(CRS_NS, 'Amount') || lookDesc.getAttribute('crs:Amount') || '1';
      const isDefaultLook = lookName === 'Adobe Color' && Number(lookAmt) === 1;
      specialSkipped.push({
        key: 'Look',
        label: `Adobe Profile / Look`,
        panel: 'Profiles & Masks (Skipped)',
        value: lookName,
        formatted: Number(lookAmt) !== 1 ? `${lookName} (${Math.round(Number(lookAmt) * 100)}%)` : lookName,
        translatable: false,
        isActive: !isDefaultLook,
        reason: 'Proprietary stubbed Adobe profile (not embedded in XMP)'
      });
    }
  }

  const camProfile = getAttr('CameraProfile');
  if (camProfile && camProfile !== 'Adobe Standard') {
    specialSkipped.push({
      key: 'CameraProfile',
      label: 'Camera Profile',
      panel: 'Profiles & Masks (Skipped)',
      value: camProfile,
      formatted: camProfile,
      translatable: false,
      isActive: true,
      reason: 'Camera-specific DCP profile'
    });
  }

  const masksEl = desc.getElementsByTagNameNS(CRS_NS, 'MaskGroupBasedCorrections')[0];
  if (masksEl) {
    const maskDescs = masksEl.getElementsByTagNameNS(RDF_NS, 'Description');
    const maskNames = [];
    for (let i = 0; i < maskDescs.length; i++) {
      const cn = maskDescs[i].getAttributeNS(CRS_NS, 'CorrectionName') || maskDescs[i].getAttribute('crs:CorrectionName');
      if (cn) maskNames.push(cn);
    }
    specialSkipped.push({
      key: 'MaskGroupBasedCorrections',
      label: 'Local / AI Masks',
      panel: 'Profiles & Masks (Skipped)',
      value: maskNames.length || 1,
      formatted: maskNames.length ? maskNames.join(', ') : '1 Mask',
      translatable: false,
      isActive: true,
      reason: 'Spatial / AI subject mask cannot exist in a global 3D LUT'
    });
  }

  const allSettings = [...settings, ...specialSkipped];
  const activeTranslatedCount = allSettings.filter((s) => s.isActive && s.translatable).length + activeCurves.length;
  const activeSkippedCount = allSettings.filter((s) => s.isActive && !s.translatable).length;

  return {
    name,
    group,
    version,
    processVersion,
    raw,
    curves,
    activeCurves,
    settings: allSettings,
    activeTranslatedCount,
    activeSkippedCount
  };
}
