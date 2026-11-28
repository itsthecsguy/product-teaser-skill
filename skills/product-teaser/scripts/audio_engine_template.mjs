#!/usr/bin/env node
/**
 * Procedural 48 kHz Stereo Music + Visual-Locked Micro-SFX Mastering Engine.
 * Synthesizes Float32 stereo buses (marimba + dotted-8th ping-pong delay, warm Rhodes,
 * kick-ducked pluck bass, studio drums, stereo Freeverb, typing keystrokes, cascades,
 * clicks, chimes, and air breaths) and masters via two-pass ffmpeg ebur128 to -17.5 LUFS.
 *
 * Customize CONFIG and CUES to lock seamlessly onto any SPEC.md beat sheet.
 * Usage: node build_audio.mjs [--out assets/mix.wav]
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/* ===================== PARAMETERIZE PER TEASER ===================== */
const CONFIG = {
  sampleRate: 48000,
  duration: 37.0,
  bpm: 122,
  gridOffset: 0.18,
  dropStart: 5.10,
  musicEnd: 34.40,
  outroStart: 30.00,
  targetLufs: -17.5,
  // Calm windows where intro picks up sparsely or drums drop out
  introQuietWindows: [[1.35, 3.25]],
  breaks: [
    [10.55, 12.05], // Intertitle 1
    [20.80, 22.30], // Intertitle 2
  ],
};

const CUES = {
  // Typing runs: { start, end, count, pitchBase?, gain? }
  typing: [
    { start: 1.45, end: 3.15, count: 24, pitchBase: 0.94, gain: 0.58 }, // Beat 1 composer
    { start: 16.85, end: 17.60, count: 6, pitchBase: 1.05, gain: 0.34 }, // Beat 4 drawer stream
    { start: 22.75, end: 23.65, count: 11, pitchBase: 0.96, gain: 0.48 }, // Beat 5 canvas edit
  ],
  // Single tactile keystrokes: { t, pan, pitch, vel }
  taps: [
    { t: 12.35, pan: 0.0, pitch: 1.15, vel: 0.62 }, // Menu open
    { t: 13.25, pan: 0.0, pitch: 0.92, vel: 0.42 }, // Option hover
    { t: 16.35, pan: 0.28, pitch: 1.10, vel: 0.65 }, // Action bar trigger
  ],
  // UI pop impulses: { t, midi, vel, pan }
  pops: [
    { t: 4.85, midi: 79, vel: 0.82, pan: 0.25 }, // Beat 1 Send
    { t: 13.85, midi: 81, vel: 0.78, pan: 0.12 }, // Beat 3B Model selected
    { t: 17.75, midi: 84, vel: 0.42, pan: 0.10 }, // Beat 4 Reply ready
    { t: 19.25, midi: 79, vel: 0.75, pan: -0.20 }, // Beat 4 CTA click
    { t: 28.55, midi: 74, vel: 0.88, pan: 0.0 }, // Beat 6 Share Copy link click
  ],
  // Ascending pentatonic staggers: { start, step, midis, vel }
  cascades: [
    { start: 5.55, step: 0.14, midis: [72, 74, 76, 79, 81], vel: 0.55 }, // Beat 2 nav roles
    { start: 33.15, step: 0.095, midis: [72, 74, 76, 79, 81], vel: 0.60 }, // Beat 7C tiles
  ],
  // Soft shimmer chords: { t, midis, vel, dur }
  chimes: [
    { t: 13.88, midis: [76, 83], vel: 0.45, dur: 0.50 },
    { t: 19.28, midis: [72, 76, 79], vel: 0.52, dur: 0.58 },
    { t: 23.90, midis: [69, 76, 81], vel: 0.48, dur: 0.70 },
    { t: 28.60, midis: [76, 79, 84], vel: 0.65, dur: 0.90 },
    { t: 34.64, midis: [65, 72, 76, 81], vel: 0.48, dur: 1.55 },
  ],
  // Rhodes hero stabs outside the main loop: { t, midis, vel, dur }
  rhodesAccents: [
    { t: 28.56, midis: [53, 57, 60, 64, 67], vel: 0.95, dur: 1.35 },
  ],
  // Marimba closing brand lockup resonance: { t, midi, vel, pan, dur, rev }
  closingMarimba: [
    { t: 34.62, midi: 69, vel: 0.72, pan: -0.22, dur: 0.95, rev: 0.55 },
    { t: 34.64, midi: 76, vel: 0.68, pan: 0.22, dur: 0.95, rev: 0.55 },
    { t: 34.66, midi: 81, vel: 0.64, pan: 0.0, dur: 1.15, rev: 0.62 },
  ],
  // Filtered air transitions: { t, dur, vel }
  breaths: [
    { t: 6.80, dur: 0.42, vel: 0.38 },
    { t: 10.55, dur: 0.38, vel: 0.34 },
    { t: 20.80, dur: 0.38, vel: 0.34 },
    { t: 26.20, dur: 0.42, vel: 0.36 },
  ],
};
/* ================================================================= */

let outArg = 'assets/mix.wav';
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--out' && process.argv[i + 1]) outArg = process.argv[++i];
}

const SR = CONFIG.sampleRate;
const DUR = CONFIG.duration;
const N = Math.round(SR * DUR);
const BEAT = 60 / CONFIG.bpm;
const SIXTEENTH = BEAT / 4;

let seed = 0x517cc1b7;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const randSigned = () => rand() * 2 - 1;
const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
const inRanges = (t, ranges) => ranges.some(([a, b]) => t >= a && t < b);

const dryL = new Float32Array(N);
const dryR = new Float32Array(N);
const marL = new Float32Array(N);
const marR = new Float32Array(N);
const revInL = new Float32Array(N);
const revInR = new Float32Array(N);

function addSample(bufL, bufR, i, val, pan = 0) {
  if (i < 0 || i >= N) return;
  const angle = (pan + 1) * (Math.PI / 4);
  bufL[i] += val * Math.cos(angle);
  bufR[i] += val * Math.sin(angle);
}

function mixBus(dstL, dstR, i, val, pan, revSend) {
  if (i < 0 || i >= N) return;
  const angle = (pan + 1) * (Math.PI / 4);
  const gL = val * Math.cos(angle);
  const gR = val * Math.sin(angle);
  dstL[i] += gL;
  dstR[i] += gR;
  if (revSend > 0) {
    revInL[i] += gL * revSend;
    revInR[i] += gR * revSend;
  }
}

function triggerMarimba(tStart, midi, vel = 0.8, pan = 0, dur = 0.28, revSend = 0.24) {
  const f = midiToFreq(midi);
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round(dur * 2.2 * SR));
  let bp1 = 0;
  let bp2 = 0;
  const c = 2 * Math.sin((Math.PI * Math.min(3400, f * 4.2)) / SR);
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    const attack = 1 - Math.exp(-dt / 0.0018);
    const tone =
      Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt / (dur * 0.45)) * 0.78 +
      Math.sin(2 * Math.PI * f * 2.0 * dt) * Math.exp(-dt / 0.065) * 0.14 +
      Math.sin(2 * Math.PI * f * 3.98 * dt) * Math.exp(-dt / 0.022) * 0.28;
    const nz = dt < 0.012 ? randSigned() * Math.exp(-dt / 0.0025) : 0;
    bp1 += c * (nz - 0.65 * bp1 - bp2);
    bp2 += c * bp1;
    mixBus(marL, marR, i, attack * (tone + bp1 * 0.26) * vel * 0.23, pan, revSend);
  }
}

function triggerRhodes(tStart, midis, vel = 0.7, dur = 1.6) {
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round((dur + 0.35) * SR));
  const lpAlpha = (2 * Math.PI * 1800) / (SR + 2 * Math.PI * 1800);
  for (let idx = 0; idx < midis.length; idx++) {
    const f = midiToFreq(midis[idx]);
    const pan = -0.25 + (idx / Math.max(1, midis.length - 1)) * 0.5;
    let lp = 0;
    for (let k = 0; k < len; k++) {
      const dt = k / SR;
      const i = i0 + k;
      if (i < 0) continue;
      const att = 1 - Math.exp(-dt / 0.006);
      const rel = dt > dur ? Math.exp(-(dt - dur) / 0.12) : 1;
      const env = att * Math.exp(-dt / 1.45) * rel;
      const vA = Math.sin(2 * Math.PI * (f - 0.7) * dt);
      const vB = Math.sin(2 * Math.PI * (f + 0.7) * dt);
      const tine = Math.sin(2 * Math.PI * f * 3.0 * dt) * Math.exp(-dt / 0.055) * 0.16;
      const raw = (0.5 * (vA + vB) + 0.15 * Math.sin(2 * Math.PI * f * 2 * dt) + tine) * env;
      lp += lpAlpha * (raw - lp);
      mixBus(dryL, dryR, i, lp * vel * 0.072, pan, 0.28);
    }
  }
}

function triggerBass(tStart, midi, vel = 0.85, dur = 0.22) {
  const f = midiToFreq(midi);
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round((dur + 0.08) * SR));
  let lp1 = 0;
  let lp2 = 0;
  let phase = 0;
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    const att = 1 - Math.exp(-dt / 0.003);
    const rel = dt > dur ? Math.exp(-(dt - dur) / 0.03) : 1;
    const ampEnv = att * Math.exp(-dt / 0.22) * rel;
    const cutHz = 125 + 820 * Math.exp(-dt / 0.055);
    const alpha = Math.min(0.65, (2 * Math.PI * cutHz) / (SR + 2 * Math.PI * cutHz));
    phase = (phase + f / SR) % 1;
    const osc = 0.62 * Math.sin(2 * Math.PI * f * dt) + 0.38 * (2 * phase - 1);
    lp1 += alpha * (osc - lp1);
    lp2 += alpha * (lp1 - lp2);
    let duck = 1;
    if (tStart + dt >= CONFIG.dropStart && tStart + dt < CONFIG.outroStart) {
      const bPos = (((tStart + dt - CONFIG.dropStart) % BEAT) + BEAT) % BEAT;
      duck = 0.45 + 0.55 * (1 - Math.exp(-bPos / 0.065));
    }
    mixBus(dryL, dryR, i, lp2 * ampEnv * duck * vel * 0.34, 0.0, 0.04);
  }
}

function triggerKick(tStart, vel = 0.9) {
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round(0.24 * SR));
  let phase = 0;
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    phase += (2 * Math.PI * (47 + 72 * Math.exp(-dt / 0.022))) / SR;
    const env = (1 - Math.exp(-dt / 0.0015)) * Math.exp(-dt / 0.075);
    const click = dt < 0.004 ? Math.sin(2 * Math.PI * 190 * dt) * Math.exp(-dt / 0.0015) * 0.25 : 0;
    addSample(dryL, dryR, i, Math.tanh((Math.sin(phase) * 1.25 + click) * env) * vel * 0.38, 0);
  }
}

function triggerSnap(tStart, vel = 0.65) {
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round(0.09 * SR));
  let bpA = 0;
  let bpB = 0;
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    const tap1 = Math.exp(-dt / 0.009) * Math.sin(2 * Math.PI * 1450 * dt);
    const tap2 = dt >= 0.011 ? Math.exp(-(dt - 0.011) / 0.018) * Math.sin(2 * Math.PI * 2750 * (dt - 0.011)) : 0;
    const nz = randSigned() * Math.exp(-dt / 0.016);
    bpA += 0.32 * (nz - bpA);
    bpB += 0.14 * (nz - bpB);
    mixBus(dryL, dryR, i, (tap1 * 0.45 + tap2 * 0.6 + (bpA - bpB) * 0.85) * vel * 0.22, 0.08, 0.32);
  }
}

function triggerShaker(tStart, vel = 0.35) {
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round(0.045 * SR));
  let prev = 0;
  let prev2 = 0;
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    const env = (dt / 0.004 < 1 ? dt / 0.004 : 1) * Math.exp(-Math.max(0, dt - 0.004) / 0.011);
    const nz = randSigned();
    const hp = nz - prev + 0.92 * prev2;
    prev = nz;
    prev2 = hp;
    mixBus(dryL, dryR, i, hp * env * vel * 0.055, -0.28, 0.14);
  }
}

function triggerKeyClick(tStart, pan = 0, pitch = 1.0, vel = 0.5) {
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round(0.025 * SR));
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    const wood = Math.sin(2 * Math.PI * 1750 * pitch * dt) * Math.exp(-dt / 0.0022);
    const thock = Math.sin(2 * Math.PI * 340 * pitch * dt) * Math.exp(-dt / 0.0055);
    const air = randSigned() * Math.exp(-dt / 0.0014) * 0.22;
    mixBus(dryL, dryR, i, (wood * 0.55 + thock * 0.5 + air) * vel * 0.16, pan, 0.10);
  }
}

function triggerUiPop(tStart, midi = 76, vel = 0.6, pan = 0) {
  const f0 = midiToFreq(midi);
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round(0.065 * SR));
  let phase = 0;
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    phase += (2 * Math.PI * f0 * (0.72 + 0.52 * (1 - Math.exp(-dt / 0.012)))) / SR;
    const env = (1 - Math.exp(-dt / 0.0015)) * Math.exp(-dt / 0.018);
    mixBus(dryL, dryR, i, Math.sin(phase) * env * vel * 0.18, pan, 0.22);
  }
}

function triggerChime(tStart, midis, vel = 0.55, dur = 0.65) {
  midis.forEach((m, idx) => {
    const t = tStart + idx * 0.028;
    const f = midiToFreq(m);
    const i0 = Math.round(t * SR);
    const len = Math.min(N - i0, Math.round(dur * 2 * SR));
    for (let k = 0; k < len; k++) {
      const dt = k / SR;
      const i = i0 + k;
      if (i < 0) continue;
      const env = (1 - Math.exp(-dt / 0.004)) * Math.exp(-dt / (dur * 0.55));
      const sig = (Math.sin(2 * Math.PI * f * dt) + 0.22 * Math.sin(2 * Math.PI * f * 2 * dt) * Math.exp(-dt / 0.15)) * env;
      mixBus(dryL, dryR, i, sig * vel * 0.095, -0.18 + idx * 0.18, 0.42);
    }
  });
}

function triggerAirBreath(tStart, dur = 0.45, vel = 0.45) {
  const i0 = Math.round(tStart * SR);
  const len = Math.min(N - i0, Math.round(dur * SR));
  let lp = 0;
  for (let k = 0; k < len; k++) {
    const dt = k / SR;
    const i = i0 + k;
    if (i < 0) continue;
    const env = Math.sin(Math.PI * (dt / dur));
    const cut = 260 + 1800 * Math.pow(env, 1.5);
    const a = (2 * Math.PI * cut) / (SR + 2 * Math.PI * cut);
    lp += a * (randSigned() - lp);
    mixBus(dryL, dryR, i, lp * env * vel * 0.075, 0, 0.35);
  }
}

/* ---------- Sequencer (Fmaj9 -> G6/9 -> Em7 -> Am9) ---------- */
const PROGRESSION = [
  { bass: 41, bassOct: 53, chord: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72, 69, 79, 81, 79, 76, 72, 69, 76, 72, 79] },
  { bass: 43, bassOct: 55, chord: [59, 62, 64, 69], arp: [71, 74, 76, 81, 76, 74, 71, 81, 83, 81, 76, 74, 71, 76, 74, 81] },
  { bass: 40, bassOct: 52, chord: [55, 59, 62, 67], arp: [67, 71, 74, 79, 74, 71, 67, 79, 83, 79, 74, 71, 67, 74, 71, 79] },
  { bass: 45, bassOct: 57, chord: [60, 64, 67, 71], arp: [72, 76, 79, 83, 79, 76, 72, 83, 84, 83, 79, 76, 72, 79, 76, 83] },
];
const ARP_ACCENTS = [0.95, 0.45, 0.80, 0.50, 0.88, 0.42, 0.72, 0.55, 0.92, 0.44, 0.76, 0.48, 0.86, 0.46, 0.72, 0.62];

for (let step = 0; ; step++) {
  const t = CONFIG.gridOffset + step * SIXTEENTH;
  if (t >= CONFIG.dropStart - 0.05) break;
  const barIdx = Math.floor(step / 16) % PROGRESSION.length;
  const sInBar = step % 16;
  const quiet = inRanges(t, CONFIG.introQuietWindows);
  if (quiet ? sInBar % 4 === 0 : sInBar % 2 === 0 || sInBar === 7 || sInBar === 13) {
    const vel = (quiet ? 0.34 : sInBar % 4 === 0 ? 0.62 : 0.44) * Math.min(1, t / 0.5 + 0.35);
    triggerMarimba(t, PROGRESSION[barIdx].arp[sInBar], vel, sInBar % 4 === 0 ? -0.24 : 0.24, 0.24, 0.30);
  }
}

const totalSteps = Math.floor((CONFIG.musicEnd - CONFIG.dropStart) / SIXTEENTH);
for (let step = 0; step < totalSteps; step++) {
  const t = CONFIG.dropStart + step * SIXTEENTH;
  const beatPos = step % 4;
  const bar = Math.floor(step / 16);
  const sInBar = step % 16;
  const prog = PROGRESSION[bar % PROGRESSION.length];
  const inBreak = inRanges(t, CONFIG.breaks);
  const isOutro = t >= CONFIG.outroStart;
  const hasDrums = !inBreak && !isOutro && t < CONFIG.outroStart - 0.05;

  if (!inBreak) {
    if (sInBar !== 5 && sInBar !== 13 ? true : rand() > 0.25) {
      const mGain = isOutro ? Math.max(0.24, 0.72 * (1 - (t - CONFIG.outroStart) / 4.8)) : 0.85;
      triggerMarimba(t, prog.arp[sInBar], ARP_ACCENTS[sInBar] * mGain, ((step % 4) - 1.5) * 0.22, isOutro ? 0.34 : 0.25, isOutro ? 0.36 : 0.24);
    }
  } else if (sInBar === 0 || sInBar === 6) {
    triggerMarimba(t, prog.arp[0], 0.45, -0.15, 0.45, 0.42);
  }

  if (sInBar === 0 && t < CONFIG.musicEnd - 0.6) {
    triggerRhodes(t, prog.chord, isOutro ? 0.46 : 0.74, isOutro ? 1.85 : 1.7);
  }
  if (!inBreak && !isOutro) {
    if (sInBar === 0 || sInBar === 6 || sInBar === 10) triggerBass(t, prog.bass, 0.90, 0.23);
    else if (sInBar === 3 || sInBar === 14) triggerBass(t, prog.bassOct, 0.68, 0.15);
  }
  if (hasDrums) {
    if (beatPos === 0) triggerKick(t, sInBar === 0 ? 0.92 : 0.82);
    if (sInBar === 4 || sInBar === 12) triggerSnap(t, 0.72);
    const shVel = beatPos === 0 ? 0.38 : beatPos === 2 ? 0.32 : 0.20;
    triggerShaker(t + (step % 2 === 1 ? 0.012 : 0), shVel);
  }
}

/* ---------- Trigger Beat-Locked Cues ---------- */
for (const run of CUES.typing) {
  for (let k = 0; k < run.count; k++) {
    const frac = run.count > 1 ? k / (run.count - 1) : 0;
    const kt = run.start + frac * (run.end - run.start) + (k % 3 === 1 ? 0.01 : 0);
    triggerKeyClick(kt, -0.35 + frac * 0.70, (run.pitchBase ?? 0.96) + (k % 5) * 0.03, (run.gain ?? 0.5) + (k % 4 === 0 ? 0.12 : 0));
  }
}
for (const tap of CUES.taps) triggerKeyClick(tap.t, tap.pan, tap.pitch, tap.vel);
for (const pop of CUES.pops) triggerUiPop(pop.t, pop.midi, pop.vel, pop.pan);
for (const c of CUES.cascades) c.midis.forEach((m, i) => triggerUiPop(c.start + i * c.step, m, c.vel, -0.38 + i * 0.16));
for (const ch of CUES.chimes) triggerChime(ch.t, ch.midis, ch.vel, ch.dur);
for (const rh of CUES.rhodesAccents) triggerRhodes(rh.t, rh.midis, rh.vel, rh.dur);
for (const mk of CUES.closingMarimba) triggerMarimba(mk.t, mk.midi, mk.vel, mk.pan, mk.dur, mk.rev);
for (const br of CUES.breaths) triggerAirBreath(br.t, br.dur, br.vel);

/* ---------- Master Delay & Freeverb Bus ---------- */
const outL = new Float32Array(N);
const outR = new Float32Array(N);
const dSamples = Math.round(3 * SIXTEENTH * SR);
const dBufL = new Float32Array(N);
const dBufR = new Float32Array(N);
let dlpL = 0;
let dlpR = 0;
const dAlpha = (2 * Math.PI * 2100) / (SR + 2 * Math.PI * 2100);
for (let i = 0; i < N; i++) {
  const fbL = i >= dSamples ? dBufR[i - dSamples] * 0.34 : 0;
  const fbR = i >= dSamples ? dBufL[i - dSamples] * 0.34 : 0;
  dlpL += dAlpha * (marL[i] + fbL - dlpL);
  dlpR += dAlpha * (marR[i] + fbR - dlpR);
  dBufL[i] = dlpL;
  dBufR[i] = dlpR;
}

const COMB_L = [1557, 1617, 1491, 1422].map((l) => ({ buf: new Float32Array(l), idx: 0, lp: 0 }));
const COMB_R = [1580, 1640, 1514, 1445].map((l) => ({ buf: new Float32Array(l), idx: 0, lp: 0 }));
const AP_L = [225, 556].map((l) => ({ buf: new Float32Array(l), idx: 0 }));
const AP_R = [248, 579].map((l) => ({ buf: new Float32Array(l), idx: 0 }));
const stepComb = (c, inp) => {
  const out = c.buf[c.idx];
  c.lp = out * 0.68 + c.lp * 0.32;
  c.buf[c.idx] = inp + c.lp * 0.72;
  c.idx = (c.idx + 1) % c.buf.length;
  return out;
};
const stepAp = (ap, inp) => {
  const b = ap.buf[ap.idx];
  ap.buf[ap.idx] = inp + b * 0.5;
  ap.idx = (ap.idx + 1) % ap.buf.length;
  return -inp + b;
};

for (let i = 0; i < N; i++) {
  const mWetL = i >= dSamples ? dBufL[i - dSamples] * 0.16 : 0;
  const mWetR = i >= dSamples ? dBufR[i - dSamples] * 0.16 : 0;
  let rL = 0;
  let rR = 0;
  for (let c = 0; c < 4; c++) {
    rL += stepComb(COMB_L[c], revInL[i] + mWetL * 0.25);
    rR += stepComb(COMB_R[c], revInR[i] + mWetR * 0.25);
  }
  rL *= 0.25;
  rR *= 0.25;
  for (let a = 0; a < 2; a++) {
    rL = stepAp(AP_L[a], rL);
    rR = stepAp(AP_R[a], rR);
  }
  const fadeOut = i > (DUR - 1.0) * SR ? Math.max(0, (N - i) / (1.0 * SR)) : 1;
  outL[i] = Math.tanh((dryL[i] + marL[i] + mWetL + rL * 0.20) * fadeOut * 0.92);
  outR[i] = Math.tanh((dryR[i] + marR[i] + mWetR + rR * 0.20) * fadeOut * 0.92);
}

/* ---------- Write Float32 Premix & Normalize to Target LUFS ---------- */
const mixPath = path.resolve(outArg);
const premixPath = path.join(path.dirname(mixPath), 'premix.wav');
fs.mkdirSync(path.dirname(mixPath), { recursive: true });

const hdr = Buffer.alloc(44);
const dataBytes = N * 8;
hdr.write('RIFF', 0);
hdr.writeUInt32LE(36 + dataBytes, 4);
hdr.write('WAVE', 8);
hdr.write('fmt ', 12);
hdr.writeUInt32LE(16, 16);
hdr.writeUInt16LE(3, 20);
hdr.writeUInt16LE(2, 22);
hdr.writeUInt32LE(SR, 24);
hdr.writeUInt32LE(SR * 8, 28);
hdr.writeUInt16LE(8, 32);
hdr.writeUInt16LE(32, 34);
hdr.write('data', 36);
hdr.writeUInt32LE(dataBytes, 40);

const pcm = Buffer.allocUnsafe(dataBytes);
for (let i = 0; i < N; i++) {
  pcm.writeFloatLE(outL[i], i * 8);
  pcm.writeFloatLE(outR[i], i * 8 + 4);
}
fs.writeFileSync(premixPath, Buffer.concat([hdr, pcm]));

const ebu = spawnSync('ffmpeg', ['-hide_banner', '-i', premixPath, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
const matches = [...(ebu.stderr || '').matchAll(/I:\s+(-?[\d.]+)\s+LUFS/g)];
if (!matches.length) throw new Error(`Could not parse ebur128 integrated LUFS:\n${ebu.stderr}`);
const integrated = parseFloat(matches[matches.length - 1][1]);
const gainDb = CONFIG.targetLufs - integrated;

execFileSync(
  'ffmpeg',
  [
    '-y', '-v', 'error', '-i', premixPath,
    '-af', `volume=${gainDb.toFixed(2)}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled`,
    '-ac', '2', '-ar', String(SR), '-c:a', 'pcm_s16le', mixPath,
  ],
  { stdio: 'inherit' },
);
fs.unlinkSync(premixPath);
console.log(`${outArg} built: premix ${integrated.toFixed(2)} LUFS -> ${CONFIG.targetLufs} LUFS (${gainDb.toFixed(2)} dB), ${DUR}s stereo`);
