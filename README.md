# product-teaser-skill

A reusable agent skill for building refined, product-faithful **1920×1080 @ 60 fps kinetic promo teaser videos** with synchronized **48 kHz stereo studio soundtracks & micro-SFX**, built with **HyperFrames**, **GSAP**, **Node.js audio DSP**, and **FFmpeg**.

Distilled from iterative studio production passes—replacing generic dark-mode/stock-photo promo templates with authentic 1:1 UI choreography, closed-form spring physics, hotspot-calibrated pointer motion, and mastered audio (`-17.5 LUFS`, `0` clipping).

## Prerequisites

- **Node.js** `>= 20`
- **FFmpeg / FFprobe** (`ffmpeg`, `ffprobe` in `PATH`)
- **Chromium** (or Playwright Chromium) for HyperFrames headless capture & live app screenshots
- **HyperFrames CLI:** invoked automatically via `TMPDIR=/tmp npx --yes hyperframes@0.9.97`

## Repository Structure

```text
product-teaser-skill/
├── README.md
├── .gitignore
└── skills/
    └── product-teaser/
        ├── SKILL.md
        ├── references/
        │   ├── aesthetic-extraction.md
        │   ├── choreography-and-motion.md
        │   ├── audio-engine.md
        │   └── hyperframes-pitfalls.md
        ├── scripts/
        │   ├── capture_app.mjs
        │   ├── audio_engine_template.mjs
        │   └── verify_render.sh
        └── templates/
            ├── composition-skeleton.html
            └── SPEC.template.md
```

## Installation

### Via `skills` CLI (from GitHub)
```bash
npx skills add itsthecsguy/product-teaser-skill
```

### Local Clone + Symlinks (Immediate Setup)
Clone anywhere on disk and symlink `skills/product-teaser` into your agent skill directories:
```bash
git clone git@github.com:itsthecsguy/product-teaser-skill.git ~/Work/product-teaser-skill
ln -sfn ~/Work/product-teaser-skill/skills/product-teaser ~/.agents/skills/product-teaser
ln -sfn ~/Work/product-teaser-skill/skills/product-teaser ~/.claude/skills/product-teaser
ln -sfn ~/Work/product-teaser-skill/skills/product-teaser ~/.gemini/config/skills/product-teaser
```

Or copy `skills/product-teaser/` directly into a project under `.agents/skills/product-teaser/`.

## Usage

Ask your coding agent inside any web/app project:

> "Use the `product-teaser` skill to create a 35–37 second 1080p 60 fps promo teaser video with sound for this app, matching its real UI aesthetic."

The agent will:
1. Extract your app's exact CSS tokens, fonts, and live Playwright screenshots.
2. Author a locked beat sheet (`SPEC.md`).
3. Synthesize and master a beat-locked 48 kHz soundtrack (`assets/mix.wav`).
4. Build a deterministic `1920×1080` HyperFrames + GSAP composition (`index.html`) with closed-form damped springs.
5. Pass `hyperframes check`, inspect every keyframe snapshot visually, render `--fps 60 --quality looks`, and audit the output video and audio directly.
