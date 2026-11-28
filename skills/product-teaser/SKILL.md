---
name: product-teaser
description: >-
  Generate polished, product-faithful 1920x1080 60fps kinetic promo teaser videos with
  synchronized 48kHz studio soundtracks using HyperFrames, GSAP, Node DSP audio synthesis,
  and FFmpeg. Use when asked to create a launch video, teaser video, product demo reel,
  or kinetic UI promo with sound for an app or feature.
---

# Product Teaser Video Skill

Build studio-grade (`1920×1080 @ 60 fps`) kinetic UI teaser videos whose visual language matches the actual product 1:1, driven by closed-form spring physics and a beat-locked procedural stereo soundtrack.

## Core Principles (Non-Negotiable)

1. **Mirror the real product 1:1 — zero generic promo slop:** Never invent dark-mode cyberpunk frames, red `✕` pain-point checklists, floating marketing hype pills, or unrelated AI stock photos. Extract real CSS tokens, fonts, weights, hairlines, radii, and live app screenshots before writing a single scene.
2. **Match launch stage truthfully:** Never write `"Shipped v1"`, `"Now live"`, or `"Ship now"` for an unshipped teaser. Use accurate room/product copy (`Join the room.`, `Ready when you are.`, `One live room.`).
3. **Show choreography, not copy:** Macro UI actions (typing, cursor clicks, switcher transitions, private review drawers, multi-cursor live editing, QR share flows) carry the narrative, punctuated by crisp 2–3 word editorial intertitles (`Any model.`, `Live canvas.`).
4. **Unhurried endings:** Always give the final showcase card/collage (`>= 1.5s`), crisp feature mark/tiles (`>= 1.4s`), and closing brand lockup (`2.2–2.5s`, under `3.0s`) room to breathe.
5. **100% deterministic scrubbing:** Drive every visual transformation and DOM state change from a single pure `render(t)` function hooked to `window.__timelines["main"]`. Never rely on CSS animations or wall-clock `requestAnimationFrame`.

## Exact Toolchain

- **Compositor & Renderer:** `TMPDIR=/tmp npx --yes hyperframes@0.9.97` (`check`, `snapshot`, `render`, `audio`)
- **Timeline Clock:** `gsap@3.12.5` scrubbed linearly against pure `render(t)`
- **Audio Engine:** Node.js `>= 20` raw 48 kHz Float32 DSP + two-pass `ffmpeg ebur128` mastering (`-17.5 LUFS`, `0` clipping)
- **Media Audit:** `ffprobe` + direct visual/audio inspection of contact sheets, click frames, and rendered `.mp4`
- **Live Capture:** Playwright/Chromium via [capture_app.mjs](./scripts/capture_app.mjs)

## References & Assets

- Aesthetics, token extraction & icon/asset hygiene: [references/aesthetic-extraction.md](./references/aesthetic-extraction.md)
- 7-beat narrative arc, closed-form springs, camera grammar & cursor math: [references/choreography-and-motion.md](./references/choreography-and-motion.md)
- Procedural 48 kHz DSP soundtrack, SFX cues & FFmpeg loudness mastering: [references/audio-engine.md](./references/audio-engine.md)
- HyperFrames, Chromium, StaticGuard & Craft lint troubleshooting: [references/hyperframes-pitfalls.md](./references/hyperframes-pitfalls.md)
- Starter templates: [templates/composition-skeleton.html](./templates/composition-skeleton.html), [templates/SPEC.template.md](./templates/SPEC.template.md)
- Scripts: [scripts/capture_app.mjs](./scripts/capture_app.mjs), [scripts/audio_engine_template.mjs](./scripts/audio_engine_template.mjs), [scripts/verify_render.sh](./scripts/verify_render.sh)

## 7-Phase Execution Workflow

Create a dedicated teaser folder inside the workspace (e.g., `teaser/`) with `assets/fonts/` (copied locally as `.woff2`), `assets/mix.wav`, `index.html`, `build_audio.mjs`, `SPEC.md`, and `REVIEW.md`. Do not modify application source code.

### 1. Product & Aesthetic Audit
1. **If the user shares reference promo videos** (e.g., X/Twitter or web links), extract a keyframe contact sheet (`ffmpeg` `tile=4x3`/`4x4`) and audio track first and inspect both visually and aurally so palette, camera grammar, pacing, and musical genre match the bar on attempt #1.
2. **For web/GUI products:** Inspect the codebase's theme tokens (`tokens.css`, Tailwind/CSS variables, typography rules, border/shadow discipline, component markup) and run [capture_app.mjs](./scripts/capture_app.mjs) against a live local server if one is running.
3. **For CLI / terminal-native products:** Run the real binary against a realistic demo repo to capture **verbatim** CLI output (flags, diagnostic codes, summaries) and stage the demo inside a realistic generic macOS terminal (e.g., Ghostty) on a luminous studio surface—never fake dark slide cards.
4. Read every captured screenshot visually, fetch official third-party vector SVGs for any integration/ecosystem wall (never hand-draw brand marks), and copy exact `.woff2` font files into `teaser/assets/fonts/`.
5. Follow [references/aesthetic-extraction.md](./references/aesthetic-extraction.md) to enforce palette fidelity, honest copy, crisp SVG icon/logo hygiene, and real UI content (no filler photography).

### 2. Lock the Beat Sheet (`SPEC.md`)
1. Copy and fill [templates/SPEC.template.md](./templates/SPEC.template.md) into `teaser/SPEC.md` following the 7-beat `30–38s` blueprint in [references/choreography-and-motion.md](./references/choreography-and-motion.md).
2. Pin exact timestamps (`0.1s` resolution) for every keystroke run, click impulse, intertitle break, zoom punch-in, and ending hold before synthesizing audio or HTML.

### 3. Build & Verify Procedural Audio (`build_audio.mjs` -> `assets/mix.wav`)
1. Copy [scripts/audio_engine_template.mjs](./scripts/audio_engine_template.mjs) to `teaser/build_audio.mjs` and customize `CONFIG` + `CUES` to match your `SPEC.md` timestamps (`typing`, `clicks`, `rolePopups`, `breaks`, `outro`). Reserve clicks strictly for physical emphasis—let the musical bed carry slide/tile transitions. See [references/audio-engine.md](./references/audio-engine.md) for instrument synthesis, dynamic range (`LRA`), and mastering details.
2. Run `node build_audio.mjs` and confirm target LUFS normalization (`alimiter=...:level=disabled` is mandatory).
3. Listen to `assets/mix.wav` directly and check both loudness (`LUFS`/`truePeakDb`) and dynamic range (`LRA ~ 5–7 LU`) before rendering. For audio-only revisions after visuals are locked, remux in `< 1s` with `ffmpeg -c:v copy` instead of re-rendering Chromium frames.

### 4. Build Deterministic Composition (`index.html`)
1. Start from [templates/composition-skeleton.html](./templates/composition-skeleton.html). Declare all fonts locally via `@font-face` with `font-display: block` and match OpenType features (`font-feature-settings`).
2. Implement `render(t)` using the closed-form damped spring solver `stepR(dt, cfg)` (`POP`, `UI`, `TXT`, `LAND`) and explicit cursor hotspot compensation (`transform-origin: 9px 6px`, subtracting `(9, 6)` from screen-space target centers).
3. Apply `data-layout-ignore` on small UI chrome/buttons/metadata `< 28px` and `data-layout-allow-overflow` on intentional pan/zoom/edge-collage wrappers per [references/hyperframes-pitfalls.md](./references/hyperframes-pitfalls.md).

### 5. Preflight Check & Snapshot Alignment Loop
1. Run `TMPDIR=/tmp npx --yes hyperframes@0.9.97 check --json`. Require `ok: true` with `0` errors across all categories and `0` warnings across `runtime`, `layout`, `contrast`, `craft`, and `audio` (keep unused files out of `assets/`).
2. Capture visual frames covering every hero beat, cursor arrival, click frame, zoom transition, and ending hold:
   ```bash
   TMPDIR=/tmp npx --yes hyperframes@0.9.97 snapshot --at 0.4,2.4,4.85,6.6,8.4,11.3,13.6,13.85,14.6,16.35,17.4,19.25,21.7,23.3,25.2,27.1,28.55,29.3,30.8,32.4,34.0,35.8
   ```
3. Visually inspect the contact sheets AND every click frame and closing brand lockup individually. Verify cursor tips land dead-center on target buttons, corner cards have no chopped text, live canvas cursors never overlap headlines or sticky titles, and custom animated SVG brand marks sit optically centered inside end-card badges. Fix any mismatch and repeat `check` + `snapshot` until clean.

### 6. Master Render (60 fps) & Media Audit
Run the bundled verification wrapper from `teaser/`:
```bash
/path/to/product-teaser/scripts/verify_render.sh . teaser.mp4
```
Confirm:
- `1920×1080`, `h264`, `60/1` fps, exact duration, `aac` `48000 Hz` stereo
- `hyperframes audio --json` reports `~ -17.5 LUFS`, `truePeakDb <= -1.0 dBTP`, `clipping.count === 0`, `warnings: []`

### 7. Direct Playback Inspection & `REVIEW.md`
Inspect the final rendered `.mp4` directly (video frames + audio sync end-to-end), record verified metrics in `teaser/REVIEW.md`, and present the `.mp4` clearly to the user.
