# Procedural 48 kHz Studio Audio & Mastering

Generate the soundtrack and UI micro-SFX **in code** as a deterministic 48 kHz stereo PCM buffer mixed with `ffmpeg`, locking every click, typing burst, popup stagger, and chord swell to the exact composition timestamps in `SPEC.md`.

---

## 1. Signal Architecture (`48 kHz` Stereo Float32)

Keep 4 separate summing buses before mastering:
- **`dryL / dryR`:** Rhodes electric piano, sidechain-ducked bass, kick, snap, shaker, keystrokes, UI pops, chimes, air breaths.
- **`marL / marR`:** Percussive marimba/kalimba arpeggio routed through a **dotted-eighth stereo ping-pong delay** (`dSamples = 3 * SIXTEENTH * SR`, `2.1 kHz` one-pole damping filter, `0.34` cross-feedback).
- **`revInL / revInR`:** Stereo Freeverb room (**4 parallel low-pass damped comb filters** with stereo offset + **2 series allpass diffusers**, mixed back at `0.20`).
- **Linear `1.0s` outro tail fade + soft `Math.tanh(s * 0.92)`** ceiling protection before WAV export.

Use a deterministic 32-bit LCG PRNG (`seed = 0x517cc1b7`) so repeated builds produce bit-identical mixes.

---

## 2. Musical Bed (`122 BPM`, `Fmaj9 → G6/9 → Em7 → Am9`)

| Section | Window | Energy & Arrangement |
| :--- | :--- | :--- |
| **Cold Open & Typing Intro** | `0.18–5.05s` | Sparse air marimba pickup (`sInBar % 2 === 0`). Thin automatically to quarter-notes (`sInBar % 4 === 0`, vel `0.34`) during active keystroke runs (`1.35–3.25s`) so typing stays tactile and unmasked. |
| **Main Groove** | `5.10–29.95s` | Four-on-the-floor warm kick + snappy dual-tap snap (`beat 2 & 4`) + 16th swung shaker (`+12ms` swing on off-steps) + muted pluck bass (ducks to `45%` on kick transients, recovering exponentially with `65ms` tau) + Rhodes sustain chords. |
| **Intertitle Drops** | `10.55–12.05s`, `20.80–22.30s` | Silence drums & bass completely across `1.5s` intertitle cards, keeping only sparse ringed marimba notes (`sInBar === 0 || 6`) and a subtle noise `triggerAirBreath` transition. |
| **Outro Lift** | `30.00–34.40s` | Drop drums cleanly at `30.00s`; taper marimba velocity and Rhodes sustain down into the final `Fmaj9` brand chime (`34.62–36.2s`). |

---

## 3. UI Micro-SFX Design Rules

Sync every visual interaction within `±20 ms` of its DOM trigger—and **practice restraint so emphasis sounds are earned**:
- **Never click-spam transitions:** Do not fire the same click/pop on every slide cut, metric card, or brand tile. Let the musical groove carry transitions; reserve crisp mechanical ticks exclusively for physically motivated moments (e.g., live typing or a signature closing brand mark animation).
- **Typing bursts (`triggerKeyClick`):** Pan smoothly L→R (`-0.35 → +0.35`) across keystrokes with slight pitch cycling (`0.94..1.06×`) using dual decaying wood+thock sines plus a `1.4 ms` noise puff, capped with a slightly lower-pitched `Enter` thock when executing a command.
- **Pop-in UI cascades (`triggerUiPop`):** When used for subtle musical cascades (not sharp clicks), sweep an ascending pentatonic marimba/glass motif (`[72, 74, 76, 79, 81]` MIDI = `C5, D5, E5, G5, A5`) matching stagger timestamps (`+85–140 ms` steps).
- **Button clicks (`Send ↑`, `Switch model`, `Post to thread`, `Copy link`):** Crisp pitch-enveloped `triggerUiPop`, layered with a warm Rhodes/chime accent on milestone confirmations (`Copy link` click, `Switch model`, `Setup complete`).
- **Intertitle breaths (`triggerAirBreath`):** Sine-windowed filtered white noise (`260 Hz → 2.0 kHz → 260 Hz` cutoff arc over `0.38–0.45s`) placed right before editorial card cuts.

> **Optional Python DSP engine:** Node (`audio_engine_template.mjs`) is the zero-dependency default. For tracks needing convolutional stereo hall IRs (`scipy.signal.fftconvolve`) or block-processed time-varying resonant filters (`scipy.signal.sosfilt`), `uv run --with numpy --with scipy python3 build_audio.py` runs cleanly in seconds without polluting project dependencies.

---

## 4. Two-Pass FFmpeg Mastering (`-17.5 LUFS`)

Write an uncompressed 32-bit IEEE float WAV (`assets/premix.wav`), measure integrated loudness, apply the exact dB trim, limit safely, write 16-bit PCM `assets/mix.wav`, and delete `premix.wav`:

1. Measure raw premix loudness:
   ```bash
   ffmpeg -hide_banner -i premix.wav -af ebur128 -f null -
   ```
   Parse the final `I: <val> LUFS` summary value and compute `gainDb = -17.5 - integrated`.
2. Normalize & lookahead limit (**critical flag below**):
   ```bash
   ffmpeg -y -v error -i premix.wav \
     -af "volume=${gainDb}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled" \
     -ac 2 -ar 48000 -c:a pcm_s16le assets/mix.wav
   ```

> **CRITICAL PITFALL:** FFmpeg's `alimiter` defaults to `level=enabled`, which adds automatic makeup gain (`+1.5 dB` on a `0.84` ceiling), pushing `-17.5 LUFS` hotter than intended! Always pass **`:level=disabled`** so `mix.wav` lands squarely on target.

### Audio Verification Gate
Run after building `mix.wav` **and** after final `.mp4` render:
```bash
TMPDIR=/tmp npx --yes hyperframes@0.9.97 audio output.mp4 --json
```
Confirm:
- `loudness.lufsIntegrated`: **`~ -17.5 LUFS`** (`-18.5` to `-16.5` for quiet architectural SaaS; `-14.0 LUFS` for punchier social-feed cuts)
- `loudness.lra` (Loudness Range): **`~ 5–7 LU`** so intros breathe and main grooves lift noticeably (avoid flat `<= 3.5 LU` mixes)
- `loudness.truePeakDb`: **`<= -1.0 dBTP`** (typically `-1.7` to `-1.0 dBTP`)
- `loudness.clipping.count`: **`0`**
- `warnings`: **`[]`**

### Fast Audio-Only Iteration (`-c:v copy`)
When iterating solely on the soundtrack after visuals are locked, remux in `< 1 s` with zero video quality loss instead of re-rendering Chromium frames:
```bash
ffmpeg -y -v error -i teaser.mp4 -i assets/mix.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -ar 48000 -movflags +faststart \
  teaser-remux.mp4
```
