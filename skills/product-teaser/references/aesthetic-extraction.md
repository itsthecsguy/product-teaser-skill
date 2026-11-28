# Aesthetic Extraction & Product Fidelity

The fastest way a product teaser fails is looking like a generic SaaS template rather than the actual product. Always extract the product's visual language from source CSS tokens and live screenshots **before** designing any scene.

---

## What to Reject Immediately (Anti-Patterns)

- **Generic promo dark mode / neon gradients:** Never force dark `#000` neon boxes, glowing borders, or generic Linear/Vercel clone templates onto a light architectural product.
- **Pain-point cliché frames:** Skip red `✕` failure cards, floating marketing hype pills, and sales copy walls. Show real workflows instead.
- **Warm editorial wallpaper washes:** If the real product uses zero-chroma neutrals (`#ffffff`, `#fafafa`, `#f2f2f2`), do **not** wash background stages in `#faf3ec`, `#eef5fc`, or `#f5f2eb` pastels. Stick strictly to the app's neutral ladder (`#fafafa` ↔ `#ffffff`).
- **Unrelated AI stock photography:** Never pad UI previews, canvas frames, or corner collages with generated lifestyle/stock images unless the actual app centers photography. Build real typographic previews and vector UI wireframes directly in HTML/SVG.
- **Premature launch copy:** Never put `"Shipped v1."`, `"Ship now"`, or `"Now live"` in a pre-launch teaser. Match the product's real stage (`Join the room.`, `Ready when you are.`, `One live room.`).

---

## Step 1: Extract Exact Design Tokens

Inspect the target repo's token files (e.g., `tokens.css`, `base.css`, Tailwind config, component stylesheets) and record:

1. **Surface neutral ladder (zero chroma example):**
   - `--n-canvas: #fafafa` (subtle architectural ground / app rail / dot-grid)
   - `--n-pane: #ffffff` (primary panes, modals, cards)
   - `--n-raised: #fafafa` (nested cards, composers, key boxes)
   - `--n-control: #f2f2f2` (pills, inline `<code>`, wireframe blocks)
   - `--n-active: #e8e8e8` (hover / active segment / selected menu row)
2. **Text & CTA inks:**
   - Primary CTA & ink `#171717`, secondary `#525252`, muted `#666666`, disabled `#b8b8b8`.
   - Maintain `>= 4.5:1` contrast (use darker semantic shades on light backgrounds).
3. **Borders, crosshairs & shadows:**
   - Elevation comes from lightness steps + `1px` inset hairlines (`inset 0 0 0 1px rgba(0, 0, 0, 0.08)` / `0.14`).
   - Reserve drop shadows (`0 20px 56px -16px rgba(0,0,0,0.10)`) strictly for floating cards, dropdowns, and dialogs.
   - Replicate architectural details like `11px` corner `+` registration crosshairs on standalone modals.
4. **Semantic color discipline:**
   - Never fill large chrome panels with saturated hues. Reserve color strictly for identity glyphs, `1px` rings, status dots (`#177848`), `10–12%` mention chips, or sticky-note fills (`#daf2e5`, `#fdf3c4`, `#fbe0ee`).
5. **Typography & OpenType features:**
   - Bundle exact `.woff2` fonts locally under `assets/fonts/` using `font-display: block`.
   - Copy `font-feature-settings` (e.g., `"ss01", "cv11"`), weights (restrained `400/500/600` in UI chrome; avoid bloated `800` weights outside product sample headlines), and tracking (`-0.03em` display, `-0.006em` body, `+0.05em` uppercase mono headers).
6. **Radii scale:** Match the app's understatement (`6px` chips/buttons, `8px` rows/stickies, `10–12px` cards/windows).

---

## Step 2: Live App Verification via Screenshots (or CLI Capture)

### Web / GUI Apps
Run [../scripts/capture_app.mjs](../scripts/capture_app.mjs) against the live dev/prod server, inspect every captured `.png` directly, and match:
- Top bar breadcrumb density and pane proportions (e.g., nav rail `350px`, linear chat `600px`, stage preview `1fr`).
- Real onboarding/share dialogs (URL boxes, interface badges, color swatches, footer spacing).
- Linear chat formatting (e.g., borderless rows rather than speech bubbles when the real app is borderless).

### CLI & Terminal-Native Products
When the product has no GUI (CLI, compiler, linter, hook runner):
- **Stage inside a realistic generic macOS terminal (e.g., Ghostty):** Render authentic macOS traffic lights (`#FF5F56`, `#FFBD2E`, `#27C93F`), the real official Ghostty SVG icon + `~/repo — ghostty` centered in the titlebar, multi-layered floating elevation shadow over a clean luminous studio backdrop, authentic zsh prompt, and blinking bar cursor.
- **Use 100% verbatim CLI output:** Run the real release binary against a realistic temp demo repo first and copy its exact output (flags, diagnostic codes like `warning[W102]`, line numbers, summaries) into the terminal panes—never paraphrase or invent commands.
- **Keep callout pills outside the camera transform:** Mount floating confirmation/telemetry pills (`✓ 6 rules compiled · 37 fixtures passed`) as siblings outside the scaled `#terminal-stage` wrapper so they stay razor-sharp during macro zooms.

### Reference Video Analysis (When Inspiration Links Are Provided)
If the user links reference promos (e.g., X/Twitter posts), inspect them before writing `SPEC.md`:
- Fetch direct MP4 metadata (e.g., `api.fxtwitter.com` or `yt-dlp`), extract a `4×3` / `4×4` keyframe contact sheet (`ffmpeg -vf "fps=1/2.5,scale=640:-1,tile=4x3"`) and stereo `.wav`, and inspect both visually and aurally to anchor palette, framing, pacing, and musical style.

---

## Step 3: Icon, Vector, Brand Wall & Margin Hygiene

- **No raw Unicode emojis in chrome:** Never write `📎` or `⏱` in UI toolbars; inline crisp monochrome Lucide-style `<svg>` icons (`stroke="currentColor"`, `stroke-width="1.8"`).
- **Official third-party brand walls (logos, fills, and fonts):**
  - Fetch real official vector SVGs rather than hand-drawing approximations: `@lobehub/icons-static-svg` on `unpkg.com` for native multi-color AI/developer logos, and `simple-icons` on `cdn.jsdelivr.net` for standard marks (Ghostty, Git, GitHub, etc.).
  - Match **light-mode vs. dark-mode fills**: monochrome `fill="currentColor"` SVGs (OpenAI, Cursor, Copilot, opencode, GitHub) must switch to crisp dark ink (`#0D0D0D` / `#18181B`) on light studio tiles, while native multi-color SVGs (Claude, Antigravity, Gemini, Amp, Windsurf) retain their native colors/gradients.
  - Pair each third-party tile with its authentic brand typeface (HyperFrames automatically fetches and deterministically injects Google Fonts linked via `<link rel="stylesheet">`).
- **Sharp pixel glyphs & QR codes:** Render bitmap brand marks (`<rect rx="0.14">`) and deterministic `15×15` SVG QR matrices (`shape-rendering="crispEdges"`) in SVG rather than blurry PNGs.
- **No accidental edge cropping on spatial collages:** Place corner UI cards inset cleanly inside margins (e.g. `left/right: 56px; top/bottom: 48px; width: 390–410px`) rather than negative offsets (`left: -30px`), so icons and first letters (`"Developer"`, `"Fixed"`) are never sliced off at `t=0`.
