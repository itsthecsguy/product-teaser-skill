# Choreography, Springs, Camera Grammar & Cursor Math

Great SaaS teaser videos feel crisp, tactile, and unhurried. Achieve this by locking a 7-beat narrative arc to closed-form physics, purposeful camera moves, and pixel-accurate cursor paths.

---

## 1. The 7-Beat Reference Arc (37.0 s @ 60 fps)

| Beat | Window | Dur | Camera & Framing | Action |
| :--- | :--- | :--- | :--- | :--- |
| **0 · Cold Open** | `0.00–1.15s` | `1.15s` | Architectural dot-grid (`#fafafa`), corner UI cards inset `56px`/`48px` | Centered real onboarding card (`Join the room.`); corner cards drift outward slowly as Beat 0 scales out (`0.96–1.18s`). |
| **1 · Macro Action** | `1.15–5.20s` | `4.05s` | `2.1×` wide composer on `#ffffff`, horizontal tracking pan (`+110` → `-480px`) | Types prompt with live mention chips (`1.42–3.14s`), pauses cleanly, pointer glides in (`4.35–4.85s`) and clicks circular send button (`4.85s`). |
| **2 · Product Reveal** | `5.20–10.60s` | `5.40s` | Full 3-pane workspace on `#fafafa`, spring settle `1.12→1.00`, subtle `+0.015` drift | Nav roles + chat messages stagger in (`5.32–6.72s`); preview step cards slide in (`6.75s`); live UI countdown flips (`7.85s`) to prevent static stretch. |
| **3A · Intertitle 1** | `10.60–12.10s` | `1.50s` | Pure `#ffffff` gallery hold | Crisp 2-word headline (`Any model.`) enters with `TXT` spring + subtle `+12px` rise. |
| **3B · Macro Switcher** | `12.10–15.40s` | `3.30s` | `1.34×` composer + open dropdown on `#fafafa` | Dropdown pops (`12.35s`), highlights option (`13.22s`), cursor clicks item (`13.85s`), trigger updates + menu closes cleanly. |
| **4 · Signature Feature** | `15.40–21.00s` | `5.60s` | Centered `#ffffff` feature card + crosshairs on dot-grid | Cursor clicks floating action toolbar (`16.35s`), private drawer expands (`16.42s`), reply streams (`16.80–17.68s`), cursor clicks primary CTA (`19.25s`) → badge pops (`✓ Posted`). |
| **5A · Intertitle 2** | `21.00–22.50s` | `1.50s` | Pure `#ffffff` gallery hold | `Live canvas.` |
| **5B · Multi-User Canvas** | `22.50–26.40s` | `3.90s` | Starts zoomed `1.26×` on hero box, pulls back (`23.90s`) to `0.96×` full frame | Live cursor types hero copy (`22.72–23.62s`); pullback reveals wireframe boxes, connector arrow, 3 sticky notes, additional collaborator cursors, and dock. |
| **6 · Share / Connect** | `26.40–30.00s` | `3.60s` | Two-up dialogs (`Share` + `Join`) → spring punch-in (`1.00→1.36×` at `27.82s`) | Partner card glides out (`opacity: clamp(1 - zoom * 1.15)`) while Share dialog centers; cursor clicks `Copy link` (`28.55s`) → `✓ Link copied`. |
| **7A · Spatial Finale** | `30.00–31.65s` | `1.65s` | Dot-grid architectural collage (`People and agents, live.`) | Summary card + 4 corner feature snippets drift gently outward. |
| **7B · Quiet Tagline** | `31.65–33.15s` | `1.50s` | Pure `#ffffff` hold | `One live room.` |
| **7C · Mark Scatter** | `33.15–34.60s` | `1.45s` | Centered `108×108px` role tiles on `#ffffff` | 5 glyph tiles stagger in (`+90ms` each), hold clearly (`~0.8s`), converge inward (`34.34–34.58s`). |
| **7D · Brand Hold** | `34.60–37.00s` | `2.40s` | Pure `#ffffff` serene hold (`>= 2.0s`, `< 3.0s`) | Column-revealed pixel brand mark + mono wordmark settles cleanly until end. |

---

## 2. Deterministic Closed-Form Physics

**Rule:** Never drive animation with CSS `transition`, CSS `@keyframes`, `setTimeout`, or `requestAnimationFrame`. HyperFrames scrubs arbitrary timestamps `t` non-linearly across parallel browser workers; `render(t)` must be a pure function of `t`.

### Closed-Form Damped Spring Solver
```js
const POP  = { zeta: 0.72, omega: 24 }; // Crisp bouncy UI pop (tiles, badges, menus)
const UI   = { zeta: 0.88, omega: 18 }; // Panels, modals, drawers, zooms
const TXT  = { zeta: 0.94, omega: 16 }; // Intertitles and headlines (minimal overshoot)
const LAND = { zeta: 1.00, omega: 14 }; // Critically damped camera pullbacks & slides

function stepR(dt, cfg) {
  if (dt <= 0) return 0;
  const { zeta, omega } = cfg;
  if (zeta >= 0.999) {
    const e = Math.exp(-omega * dt);
    return clamp(1 - e * (1 + omega * dt), 0, 1.02);
  }
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const e = Math.exp(-zeta * omega * dt);
  return 1 - e * (Math.cos(wd * dt) + ((zeta * omega) / wd) * Math.sin(wd * dt));
}
```
Notice the opacity rule when pairing opacity with underdamped overshoot: clamp opacity separately (`clamp(stepR(...) * 2.2)`) so fade-in finishes cleanly while position/scale executes its subtle physical settle.

---

## 3. Cursor Calibration & Overlap Discipline

### Hotspot Alignment Formula
A `52×52` cursor SVG built in `viewBox="0 0 28 28"` whose pointer tip sits at `(5, 3)` has its real tip at:
- `tipOffsetX = (5 / 28) * 52 = 9.29px` → **`9px`**
- `tipOffsetY = (3 / 28) * 52 = 5.57px` → **`6px`**

Two mandatory CSS/math rules:
1. Set `transform-origin: 9px 6px;` on `#cursor` so click compression (`scale(0.80)`) scales **around the tip** instead of shifting the pointer sideways off small buttons.
2. Compute exact button center inside any scaled camera container (`transform-origin: Ox Oy`, `translate(tx, ty) scale(sc)`):
   $$\text{screenX} = O_x + t_x + (p_x - O_x) \cdot s_c$$
   $$\text{screenY} = O_y + t_y + (p_y - O_y) \cdot s_c$$
   Then set cursor transform coordinates to `(screenX - 9, screenY - 6)`. **Always inspect the exact click timestamp with `hyperframes snapshot --at ...`**—never guess vertical coordinates from memory.

### CLI Continuous Macro-to-Wide Camera Pattern
For terminal-native tools, tell the entire multi-command workflow (e.g., `lint` → `setup` → `try`) continuously inside **one** macOS terminal window using focal-point virtual camera math (`tx = 960 - fx * scale`, `ty = 540 - fy * scale`):
1. **Macro typing (`scale ~ 2.0×`):** Lock focal point `(fx, fy)` right on the top-left prompt as the opening command types live.
2. **Wide reveal (`scale 1.0×`):** Pull smoothly back (`easeInOutCubic` over `~1.0 s`) to `(960, 540)` as real CLI output streams line by line and a floating white callout pill enters outside the window edge.
3. **Diagnostic / enforcement punch-in (`scale ~ 1.38–1.42×`):** Push smoothly onto the key highlighted output block (`deny` / `warning[W102]`), then relax back to `~1.03×` as the passing recovery command and final confirmation pill appear.

### Canvas Multi-Cursor & Closing SVG Mark Placement
- Place typing cursors (e.g., `Writer`) at the **bottom-right edge** of the active selection frame so they never cross or mask the live typed string.
- Place ambient collaborator cursors (`Designer`, `Mara`) in open margins outside sticky notes and headings—verify at the full pullback timestamp (`e.g. 25.2s`) that zero cursor pills cover sticky titles like `Palette`.
- **Custom SVG brand marks inside end-card badges:** Inspect the closing hold snapshot closely to confirm concentric pivot transforms and optical `viewBox` centering—watch for leftover `translate()` offsets when moving multi-part animated SVG icons into compact square or squircle badges.
