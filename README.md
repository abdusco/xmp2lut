# XMP2LUT

Convert Adobe Lightroom `.xmp` develop presets into 3D `.cube` LUTs right in your browser—100% local, private, and offline-capable.

## Features

- **Load presets your way:** Drag and drop `.xmp` files, pick individual files or an entire folder, or paste (`⌘V` / `Ctrl+V`). Your library stays saved locally in your browser.
- **Live photo preview:** Drop, select, or paste your own photos into the thumbnail strip and compare Before / After with an interactive split slider and strength control.
- **Settings & tone curve inspector:** View all active preset adjustments grouped by Lightroom panel, inspect RGB / Red / Green / Blue point curves (hover a channel to isolate it), and see which settings can or cannot be translated.
- **Single & batch export:** Export `17³`, `33³`, or `65³` `.cube` LUTs individually or batch-download selected presets as a `.zip`.

## Finding Your Lightroom Presets

- **macOS (Custom Presets):** `~/Library/Application Support/Adobe/CameraRaw/Settings`
- **macOS (Imported Packs):** `~/Library/Application Support/Adobe/CameraRaw/ImportedSettings`
- **Windows:** `%APPDATA%\Adobe\CameraRaw\Settings`

> **macOS tip:** Click **Folder**, press `⌘⇧G` in the dialog, and paste one of the paths above.

## What Translates to a 3D LUT

A `.cube` 3D LUT transforms each pixel based purely on its color.

- **Translated:** Basic tone (Exposure, Contrast, Highlights, Shadows, Whites, Blacks, Vibrance, Saturation, B&W, relative Temp/Tint), Point & Parametric Tone Curves, HSL / Color Mixer, Split Toning & Color Grading, and Camera Calibration.
- **Not translatable (automatically flagged & skipped):** Spatial/local filters (Clarity, Texture, Dehaze, Sharpening, Noise Reduction), procedural/positional effects (Grain, Vignette), lens corrections, AI/local masks, and proprietary Adobe Profiles / Looks.

## Privacy

Nothing is uploaded. All parsing, previews, storage (IndexedDB), and `.cube` generation happen entirely in your browser.
