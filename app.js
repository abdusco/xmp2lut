import { parseXmp } from './xmp-parser.js';
import { buildCurveLUT, generate3DLUT, applyLUTToImageData } from './color-engine.js';
import { formatCubeFile, sanitizeFilename, downloadBlob, buildZipBlob } from './cube-writer.js';
import { loadAllPresets, savePresets, deletePresetById, clearAllPresets } from './storage.js';

// Register Service Worker for offline PWA support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

/**
 * Generate a built-in high-DPI synthetic test image (sky, mountains, foliage, 8 HSL swatches, skin tones, grayscale ramp).
 * @param {number} [width=1440]
 * @param {number} [height=900]
 * @returns {{imageData: ImageData, thumbUrl: string}}
 */
function createBuiltInTestImage(width = 1440, height = 900) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  const s = width / 720;

  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.58);
  sky.addColorStop(0, '#1e4e8c');
  sky.addColorStop(0.55, '#68a4d8');
  sky.addColorStop(0.85, '#e8c49a');
  sky.addColorStop(1, '#f4a261');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.58);

  const sun = ctx.createRadialGradient(width * 0.72, height * 0.36, 8 * s, width * 0.72, height * 0.36, 150 * s);
  sun.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
  sun.addColorStop(0.35, 'rgba(255, 200, 130, 0.45)');
  sun.addColorStop(1, 'rgba(255, 180, 100, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, width, height * 0.6);

  ctx.fillStyle = '#3b4f6b';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.55);
  ctx.lineTo(width * 0.22, height * 0.36);
  ctx.lineTo(width * 0.44, height * 0.50);
  ctx.lineTo(width * 0.68, height * 0.32);
  ctx.lineTo(width, height * 0.48);
  ctx.lineTo(width, height * 0.62);
  ctx.lineTo(0, height * 0.62);
  ctx.closePath();
  ctx.fill();

  const hill = ctx.createLinearGradient(0, height * 0.48, 0, height * 0.78);
  hill.addColorStop(0, '#2d5a3c');
  hill.addColorStop(0.5, '#3f7a44');
  hill.addColorStop(1, '#1c3323');
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.54);
  ctx.quadraticCurveTo(width * 0.32, height * 0.44, width * 0.62, height * 0.56);
  ctx.quadraticCurveTo(width * 0.85, height * 0.64, width, height * 0.52);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, height * 0.68, width, height * 0.32);

  const swatches = [
    '#d9383a', '#e87a2e', '#e5c635', '#3ca352',
    '#28a6b5', '#2f6fd6', '#7e4dd2', '#d64595',
    '#f3d2bd', '#d9a482', '#a86e4c', '#5b3826'
  ];
  const pad = Math.round(16 * s);
  const gap = Math.round(8 * s);
  const swW = (width - pad * 2 - gap * (swatches.length - 1)) / swatches.length;
  const swY = Math.round(height * 0.715);
  const swH = Math.round(48 * s);
  swatches.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(pad + i * (swW + gap)), swY, Math.round(swW), swH);
  });

  const rampY = swY + swH + Math.round(14 * s);
  const rampH = Math.round(26 * s);
  const gray = ctx.createLinearGradient(pad, 0, width - pad, 0);
  gray.addColorStop(0, '#000000');
  gray.addColorStop(0.5, '#808080');
  gray.addColorStop(1, '#ffffff');
  ctx.fillStyle = gray;
  ctx.fillRect(pad, rampY, width - pad * 2, rampH);

  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = Math.max(1, Math.round(s));
  ctx.strokeRect(pad, rampY, width - pad * 2, rampH);

  // Compact thumbnail for strip
  const tc = document.createElement('canvas');
  tc.width = 160;
  tc.height = 100;
  tc.getContext('2d').drawImage(c, 0, 0, 160, 100);

  return {
    imageData: ctx.getImageData(0, 0, width, height),
    thumbUrl: tc.toDataURL('image/jpeg', 0.8)
  };
}

/**
 * Decode an image File into a preview-sized ImageData buffer and a compact thumbnail data URL.
 * @param {File} file
 * @returns {Promise<{id: string, name: string, imageData: ImageData, thumbUrl: string, builtin: boolean}>}
 */
function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      // Main preview buffer (capped at 1600px wide for crisp HiDPI live LUT rendering)
      const maxW = 1600;
      const scale = Math.min(1, maxW / img.width);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);

      // Small thumbnail data URL
      const tw = 120;
      const th = Math.max(1, Math.round((img.height / img.width) * tw));
      const tc = document.createElement('canvas');
      tc.width = tw;
      tc.height = th;
      tc.getContext('2d').drawImage(img, 0, 0, tw, th);
      const thumbUrl = tc.toDataURL('image/jpeg', 0.75);

      URL.revokeObjectURL(url);
      resolve({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || 'Pasted image',
        imageData,
        thumbUrl,
        builtin: false
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not decode ${file.name}`));
    };
    img.src = url;
  });
}

const LIGHTROOM_PATHS = [
  { label: 'macOS — Custom Develop Presets', path: '~/Library/Application Support/Adobe/CameraRaw/Settings' },
  { label: 'macOS — Imported Preset Packs', path: '~/Library/Application Support/Adobe/CameraRaw/ImportedSettings' },
  { label: 'Windows — Custom & Imported Presets', path: '%APPDATA%\\Adobe\\CameraRaw\\Settings' }
];

document.addEventListener('alpine:init', () => {
  Alpine.data('xmp2lut', () => ({
    // Library state (persisted locally in IndexedDB)
    library: [], // { id, name, group, source, xml, parsed, selected, addedAt }
    collapsedGroups: {},
    search: '',
    activeId: null,
    draggingFiles: false,
    draggingWindow: false,
    draggingPreview: false,
    dragCounter: 0,
    lightroomPaths: LIGHTROOM_PATHS,

    // Inspector & Export options
    showAllSettings: false,
    lutSize: 33,
    lutAmount: 100,
    hoveredCurve: null,

    // Multi-image preview state
    previewImages: [], // { id, name, thumbUrl, imageData, builtin }
    activeImageId: 'builtin',
    splitPos: 50,
    isDraggingSplit: false,
    showBeforeOnly: false,

    // UI Feedback
    toast: '',
    toastTimer: null,
    isExporting: false,
    installPrompt: null,

    /**
     * Initialize the Alpine component: create the built-in test image, bind global listeners,
     * and restore locally saved presets from IndexedDB.
     * @returns {Promise<void>}
     */
    async init() {
      const builtIn = createBuiltInTestImage();
      this.previewImages = [
        {
          id: 'builtin',
          name: 'Test Chart',
          thumbUrl: builtIn.thumbUrl,
          imageData: builtIn.imageData,
          builtin: true
        }
      ];
      this.activeImageId = 'builtin';

      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.installPrompt = e;
      });

      window.addEventListener('paste', (e) => this.handlePaste(e));

      // Restore user's locally saved presets from IndexedDB
      const saved = await loadAllPresets();
      if (saved.length) {
        for (const rec of saved) {
          try {
            const parsed = parseXmp(rec.xml, rec.name);
            this.library.push({
              ...rec,
              parsed,
              selected: false
            });
          } catch {
            // Skip any corrupted stored record
          }
        }
        if (this.library.length) {
          this.selectPreset(this.library[0].id);
        }
      }

      this.$watch('lutAmount', () => this.renderPreview());
      this.$watch('showBeforeOnly', () => this.renderPreview());
      this.$watch('hoveredCurve', () => this.renderCurveCanvas());
    },

    /**
     * Show a temporary toast notification.
     * @param {string} msg
     * @returns {void}
     */
    notify(msg) {
      this.toast = msg;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toast = '';
      }, 3200);
    },

    /**
     * Copy a Lightroom preset folder path to the clipboard.
     * @param {string} path
     * @returns {Promise<void>}
     */
    async copyPath(path) {
      try {
        await navigator.clipboard.writeText(path);
        this.notify('Copied path — press ⌘⇧G in Finder file dialog to jump straight there.');
      } catch {
        this.notify(path);
      }
    },

    /**
     * Trigger the browser's PWA install prompt if available.
     * @returns {Promise<void>}
     */
    async installPwa() {
      if (!this.installPrompt) return;
      this.installPrompt.prompt();
      await this.installPrompt.userChoice;
      this.installPrompt = null;
    },

    /**
     * Library entries matching the current sidebar search query.
     * @returns {Array<object>}
     */
    get filteredLibrary() {
      const q = this.search.trim().toLowerCase();
      if (!q) return this.library;
      return this.library.filter(
        (p) => p.name.toLowerCase().includes(q) || p.group.toLowerCase().includes(q)
      );
    },

    /**
     * Filtered library entries grouped by preset group name.
     * @returns {Array<{group: string, items: Array<object>}>}
     */
    get groupedLibrary() {
      const map = new Map();
      for (const item of this.filteredLibrary) {
        if (!map.has(item.group)) map.set(item.group, []);
        map.get(item.group).push(item);
      }
      return Array.from(map.entries()).map(([group, items]) => ({ group, items }));
    },

    /**
     * Currently active library record, or `null` if none is selected.
     * @returns {object | null}
     */
    get activeEntry() {
      return this.library.find((p) => p.id === this.activeId) || null;
    },

    /**
     * Parsed XMP preset object for the active library record.
     * @returns {ReturnType<typeof parseXmp> | null}
     */
    get activePreset() {
      return this.activeEntry?.parsed || null;
    },

    /**
     * Currently active preview image from the thumbnail strip.
     * @returns {{id: string, name: string, thumbUrl: string, imageData: ImageData, builtin: boolean} | null}
     */
    get activeImage() {
      return this.previewImages.find((img) => img.id === this.activeImageId) || this.previewImages[0] || null;
    },

    /**
     * Number of presets currently checked for batch ZIP export.
     * @returns {number}
     */
    get selectedCount() {
      return this.library.filter((p) => p.selected).length;
    },

    /**
     * Toggle collapse state for a preset group in the sidebar.
     * @param {string} group
     * @returns {void}
     */
    toggleGroup(group) {
      this.collapsedGroups[group] = !this.collapsedGroups[group];
    },

    /**
     * Select or deselect all currently visible (filtered) presets.
     * @param {boolean} checked
     * @returns {void}
     */
    selectAllVisible(checked) {
      for (const item of this.filteredLibrary) {
        item.selected = checked;
      }
    },

    /**
     * Set the active preset and re-render the live preview and tone curve.
     * @param {string} id
     * @returns {void}
     */
    selectPreset(id) {
      const entry = this.library.find((p) => p.id === id);
      if (!entry) return;
      this.activeId = id;
      this.hoveredCurve = null;
      this.$nextTick(() => {
        this.renderPreview();
        this.renderCurveCanvas();
      });
    },

    /**
     * Switch the active preview image from the thumbnail strip.
     * @param {string} id
     * @returns {void}
     */
    selectImage(id) {
      if (!this.previewImages.some((img) => img.id === id)) return;
      this.activeImageId = id;
      this.$nextTick(() => this.renderPreview());
    },

    /**
     * Remove a user-added image from the thumbnail strip.
     * @param {string} id
     * @returns {void}
     */
    removeImage(id) {
      const target = this.previewImages.find((img) => img.id === id);
      if (!target || target.builtin) return;
      this.previewImages = this.previewImages.filter((img) => img.id !== id);
      if (this.activeImageId === id) {
        this.activeImageId = this.previewImages[this.previewImages.length - 1]?.id || 'builtin';
        this.$nextTick(() => this.renderPreview());
      }
    },

    /**
     * Delete a single preset from state and IndexedDB.
     * @param {string} id
     * @returns {Promise<void>}
     */
    async removePreset(id) {
      this.library = this.library.filter((p) => p.id !== id);
      await deletePresetById(id);
      if (this.activeId === id) {
        this.activeId = this.library[0]?.id || null;
        this.hoveredCurve = null;
        this.$nextTick(() => {
          this.renderPreview();
          this.renderCurveCanvas();
        });
      }
    },

    /**
     * Clear all saved presets from state and IndexedDB.
     * @returns {Promise<void>}
     */
    async clearLibrary() {
      if (!this.library.length) return;
      this.library = [];
      this.activeId = null;
      await clearAllPresets();
      this.notify('Cleared local preset library.');
    },

    /**
     * Parse and insert (or overwrite by name+group) an XMP preset in the in-memory library.
     * @param {string} xml
     * @param {string} fallbackName
     * @param {string} [source='Upload']
     * @param {string} [defaultGroup='Custom Presets']
     * @returns {Promise<object>}
     */
    async addXmlPreset(xml, fallbackName, source = 'Upload', defaultGroup = 'Custom Presets') {
      const parsed = parseXmp(xml, fallbackName);
      const group = parsed.group || defaultGroup;
      const existingIdx = this.library.findIndex(
        (p) => p.name === parsed.name && p.group === group
      );
      const id = existingIdx >= 0
        ? this.library[existingIdx].id
        : `xmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const record = {
        id,
        name: parsed.name,
        group,
        source,
        xml,
        parsed,
        selected: true,
        addedAt: Date.now()
      };

      if (existingIdx >= 0) {
        this.library.splice(existingIdx, 1, record);
      } else {
        this.library.unshift(record);
      }
      return record;
    },

    /**
     * Load one or more `.xmp` files into the library and persist them to IndexedDB.
     * @param {FileList|File[]} fileList
     * @returns {Promise<void>}
     */
    async handleFiles(fileList) {
      const files = Array.from(fileList || []).filter((f) => f.name.toLowerCase().endsWith('.xmp'));
      if (!files.length) {
        this.notify('No .xmp preset files found.');
        return;
      }
      const added = [];
      for (const file of files) {
        try {
          const xml = await file.text();
          const relFolder = file.webkitRelativePath ? file.webkitRelativePath.split('/')[0] : '';
          const rec = await this.addXmlPreset(xml, file.name, 'File', relFolder || 'Custom Presets');
          added.push(rec);
        } catch (err) {
          this.notify(`Skipped ${file.name}: ${err.message}`);
        }
      }
      if (added.length) {
        await savePresets(added);
        this.selectPreset(added[0].id);
        this.notify(`Saved ${added.length} preset${added.length === 1 ? '' : 's'} locally.`);
      }
    },

    /**
     * Decode and append one or more image files to the preview thumbnail strip.
     * @param {FileList|File[]} fileList
     * @returns {Promise<void>}
     */
    async handlePreviewImages(fileList) {
      const files = Array.from(fileList || []).filter(
        (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)
      );
      if (!files.length) return;

      const added = [];
      for (const file of files) {
        try {
          const item = await loadImageFile(file);
          this.previewImages.push(item);
          added.push(item);
        } catch (err) {
          this.notify(err.message);
        }
      }
      if (added.length) {
        this.activeImageId = added[0].id;
        this.$nextTick(() => this.renderPreview());
        this.notify(
          added.length === 1
            ? `Added photo "${added[0].name}"`
            : `Added ${added.length} photos to preview strip`
        );
      }
    },

    /**
     * Route a mixed batch of `.xmp` presets and image files to their respective loaders.
     * @param {FileList|File[]} fileList
     * @returns {Promise<void>}
     */
    async handleMixedFiles(fileList) {
      const all = Array.from(fileList || []);
      if (!all.length) return;
      const xmps = all.filter((f) => f.name.toLowerCase().endsWith('.xmp'));
      const imgs = all.filter(
        (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)
      );

      if (xmps.length) await this.handleFiles(xmps);
      if (imgs.length) await this.handlePreviewImages(imgs);
      if (!xmps.length && !imgs.length) {
        this.notify('Drop .xmp preset files or images (JPG, PNG, WebP).');
      }
    },

    /**
     * Handle drag-and-drop onto the window or sidebar dropzone.
     * @param {DragEvent} e
     * @returns {void}
     */
    handleDrop(e) {
      this.draggingFiles = false;
      this.draggingWindow = false;
      this.draggingPreview = false;
      this.dragCounter = 0;
      this.handleMixedFiles(e.dataTransfer?.files);
    },

    /**
     * Handle drag-and-drop onto the preview stage.
     * @param {DragEvent} e
     * @returns {void}
     */
    handlePreviewDrop(e) {
      this.draggingPreview = false;
      this.draggingWindow = false;
      this.dragCounter = 0;
      this.handleMixedFiles(e.dataTransfer?.files);
    },

    /**
     * Handle global paste (`⌘V` / `Ctrl+V`) for `.xmp` files, raw XMP XML text, or images.
     * @param {ClipboardEvent} e
     * @returns {Promise<void>}
     */
    async handlePaste(e) {
      const tag = e.target?.tagName;
      const dt = e.clipboardData;
      if (!dt) return;

      const files = Array.from(dt.files || []);
      if (files.length) {
        e.preventDefault();
        await this.handleMixedFiles(files);
        return;
      }

      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const text = (dt.getData('text/plain') || '').trim();
      if (text && (text.includes('xmpmeta') || text.includes('rdf:Description') || text.includes('camera-raw-settings'))) {
        e.preventDefault();
        try {
          const rec = await this.addXmlPreset(text, 'Pasted Preset', 'Paste', 'Pasted Presets');
          await savePresets([rec]);
          this.selectPreset(rec.id);
          this.notify(`Loaded pasted preset "${rec.name}".`);
        } catch (err) {
          this.notify('Could not parse pasted XMP: ' + err.message);
        }
      }
    },

    /**
     * Render the Before and After canvases using a fast 17³ 3D LUT preview.
     * @returns {void}
     */
    renderPreview() {
      const beforeCanvas = this.$refs.beforeCanvas;
      const afterCanvas = this.$refs.afterCanvas;
      const base = this.activeImage?.imageData;
      if (!beforeCanvas || !afterCanvas || !base) return;

      const { width, height } = base;
      beforeCanvas.width = width;
      beforeCanvas.height = height;
      afterCanvas.width = width;
      afterCanvas.height = height;

      const bCtx = beforeCanvas.getContext('2d');
      bCtx.putImageData(base, 0, 0);

      const aCtx = afterCanvas.getContext('2d');
      if (!this.activePreset || this.showBeforeOnly) {
        aCtx.putImageData(base, 0, 0);
        return;
      }

      const previewLut = generate3DLUT(this.activePreset, 17, this.lutAmount / 100);
      const graded = applyLUTToImageData(base, previewLut);
      aCtx.putImageData(graded, 0, 0);
    },

    /**
     * Active non-identity point tone curves with pre-sampled 1D LUTs for rendering and legend display.
     * @returns {Array<{key: string, color: string, label: string, lut: Float32Array, pts: Array<[number, number]>}>}
     */
    get curveMeta() {
      const p = this.activePreset;
      if (!p) return [];
      const defs = [
        { key: 'rgb', color: '#f1f5f9', label: 'RGB' },
        { key: 'red', color: '#f87171', label: 'Red' },
        { key: 'green', color: '#4ade80', label: 'Green' },
        { key: 'blue', color: '#60a5fa', label: 'Blue' }
      ];
      const out = [];
      for (const d of defs) {
        const pts = p.curves?.[d.key];
        const lut = buildCurveLUT(pts, 256);
        if (lut) {
          out.push({ ...d, lut, pts });
        }
      }
      return out;
    },

    /**
     * Draw HiDPI point tone curves on `<canvas>`, highlighting `hoveredCurve` and dimming other channels.
     * @returns {void}
     */
    renderCurveCanvas() {
      const canvas = this.$refs.curveCanvas;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const cssSize = 220;
      canvas.width = cssSize * dpr;
      canvas.height = cssSize * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      const pad = 10;
      const w = cssSize - pad * 2;
      const h = cssSize - pad * 2;

      // Background
      ctx.fillStyle = '#0d0f14';
      ctx.fillRect(0, 0, cssSize, cssSize);

      // 4x4 grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const pos = pad + (w * i) / 4;
        ctx.beginPath();
        ctx.moveTo(pos, pad);
        ctx.lineTo(pos, pad + h);
        ctx.stroke();

        const posY = pad + (h * i) / 4;
        ctx.beginPath();
        ctx.moveTo(pad, posY);
        ctx.lineTo(pad + w, posY);
        ctx.stroke();
      }

      // Identity diagonal
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad, pad + h);
      ctx.lineTo(pad + w, pad);
      ctx.stroke();
      ctx.restore();

      // Order curves so the hovered channel (if any) renders last on top
      const curves = this.curveMeta;
      const baseOrder = ['red', 'green', 'blue', 'rgb'];
      const ordered = this.hoveredCurve
        ? [...baseOrder.filter((k) => k !== this.hoveredCurve), this.hoveredCurve]
        : baseOrder;

      for (const key of ordered) {
        const c = curves.find((x) => x.key === key);
        if (!c) continue;

        const isHovered = this.hoveredCurve === key;
        const isDimmed = Boolean(this.hoveredCurve) && !isHovered;

        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.18 : 1.0;
        ctx.strokeStyle = c.color;
        ctx.lineWidth = isHovered ? 2.8 : isDimmed ? 1.25 : key === 'rgb' ? 2.25 : 1.75;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (isHovered) {
          ctx.shadowColor = c.color;
          ctx.shadowBlur = 8;
        }

        ctx.beginPath();
        for (let i = 0; i < c.lut.length; i++) {
          const x = pad + (i / (c.lut.length - 1)) * w;
          const y = pad + (1 - c.lut[i]) * h;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Control points
        ctx.shadowBlur = 0;
        ctx.fillStyle = c.color;
        const radius = isHovered ? 3.8 : isDimmed ? 2.0 : 3.0;
        for (const [px, py] of c.pts) {
          const cx = pad + (px / 255) * w;
          const cy = pad + (1 - py / 255) * h;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
          if (isHovered) {
            ctx.strokeStyle = '#0d0f14';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    },

    /**
     * Update the Before/After split slider position from pointer/touch coordinates.
     * @param {MouseEvent|TouchEvent} e
     * @returns {void}
     */
    updateSplit(e) {
      const stage = this.$refs.previewStage;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      this.splitPos = Math.max(0, Math.min(100, pct));
    },

    /**
     * Active (or all, when `showAllSettings` is true) settings grouped by Lightroom panel for the inspector UI.
     * @returns {Array<{name: string, items: Array<object>, isSkipped: boolean}>}
     */
    get inspectorPanels() {
      const p = this.activePreset;
      if (!p) return [];

      const panelOrder = [
        'Basic',
        'Parametric Curve',
        'HSL / Color Mixer',
        'Color Grading',
        'Calibration',
        'Spatial & Detail (Skipped)',
        'Effects & Optics (Skipped)',
        'Profiles & Masks (Skipped)'
      ];

      const map = new Map();
      for (const s of p.settings) {
        if (!this.showAllSettings && !s.isActive) continue;
        if (!map.has(s.panel)) map.set(s.panel, []);
        map.get(s.panel).push(s);
      }

      const result = [];
      for (const name of panelOrder) {
        if (!map.has(name)) continue;
        const items = map.get(name);
        const isSkipped = items.every((i) => !i.translatable);
        result.push({ name, items, isSkipped });
      }
      return result;
    },

    /**
     * Generate and download a `.cube` file for the currently active preset.
     * @returns {void}
     */
    exportSingle() {
      if (!this.activePreset || this.activePreset.activeTranslatedCount === 0) return;
      const size = Number(this.lutSize);
      const amount = Number(this.lutAmount) / 100;
      const lut = generate3DLUT(this.activePreset, size, amount);
      const text = formatCubeFile(this.activePreset.name, lut);
      const filename = `${sanitizeFilename(this.activePreset.name)}.cube`;
      downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename);
      this.notify(`Exported ${filename} (${size}³)`);
    },

    /**
     * Batch-export all selected translatable presets into a single `.zip` archive.
     * @returns {Promise<void>}
     */
    async exportSelectedZip() {
      const chosen = this.library.filter((p) => p.selected);
      if (!chosen.length) {
        this.notify('Select at least one preset in the sidebar first.');
        return;
      }
      const translatable = chosen.filter((p) => p.parsed?.activeTranslatedCount > 0);
      const skippedCount = chosen.length - translatable.length;
      if (!translatable.length) {
        this.notify('None of the selected presets have LUT-translatable settings.');
        return;
      }
      this.isExporting = true;
      const size = Number(this.lutSize);
      const amount = Number(this.lutAmount) / 100;
      const files = [];
      const usedNames = new Set();

      try {
        for (const entry of translatable) {
          const lut = generate3DLUT(entry.parsed, size, amount);
          const content = formatCubeFile(entry.parsed.name, lut);
          const folder = sanitizeFilename(entry.group || 'Presets');
          let base = `${folder}/${sanitizeFilename(entry.parsed.name)}.cube`;
          let n = 2;
          while (usedNames.has(base)) {
            base = `${folder}/${sanitizeFilename(entry.parsed.name)} (${n++}).cube`;
          }
          usedNames.add(base);
          files.push({ name: base, content });
        }
        const zipBlob = buildZipBlob(files);
        downloadBlob(zipBlob, `lightroom-luts-${size}x${size}x${size}.zip`);
        this.notify(
          skippedCount > 0
            ? `Exported ${files.length} LUTs (${skippedCount} non-translatable skipped).`
            : `Exported ${files.length} LUTs in ZIP.`
        );
      } catch (err) {
        this.notify('Batch export failed: ' + err.message);
      } finally {
        this.isExporting = false;
      }
    }
  }));
});
