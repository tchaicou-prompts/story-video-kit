// Monta a trilha final do filme (genérico): voz editada + música da banda + efeitos sintetizados.
// Lê ../roteiro.config.mjs (arquivos, níveis, efeitos) e data/timing.json (gerado por scripts/timing.mjs).
// Requer ffmpeg no PATH. Uso: node scripts/timing.mjs && node scripts/build-audio.mjs
// Saídas: assets/audio/vo_edit.wav, assets/audio/sfx.wav, assets/audio/master.wav (48 kHz, -14 LUFS)
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const P = (p) => join(ROOT, p);
const T = JSON.parse(readFileSync(P("data/timing.json"), "utf8"));
const C = await import(pathToFileURL(P("roteiro.config.mjs")).href);
const L = C.LEVELS;
const SR = 48000;
const N = Math.ceil(T.duration * SR);
const TMP = P(".build-audio");
mkdirSync(TMP, { recursive: true });

const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { maxBuffer: 1 << 30 });
function decode(file, filter, ch) {
  const args = ["-i", file];
  if (filter) args.push("-af", filter);
  args.push("-ac", String(ch), "-ar", String(SR), "-f", "f32le", "-");
  const b = execFileSync("ffmpeg", ["-v", "error", ...args], { maxBuffer: 1 << 30 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
function wav(file, chans) {
  const n = chans[0].length, c = chans.length;
  const buf = Buffer.alloc(44 + n * c * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * c * 4, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(c, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * c * 4, 28); buf.writeUInt16LE(c * 4, 32); buf.writeUInt16LE(32, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * c * 4, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { buf.writeFloatLE(chans[k][i], o); o += 4; }
  writeFileSync(file, buf);
}
function ebur(file) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
  const s = r.stderr;
  const I = +(/I:\s+(-?[\d.]+) LUFS/.exec(s.slice(s.lastIndexOf("Summary")))?.[1]);
  const tp = +(/Peak:\s+(-?[\d.]+) dBFS/.exec(s.slice(s.lastIndexOf("Summary")))?.[1]);
  return { I, tp };
}
const dbToLin = (db) => Math.pow(10, db / 20);

// ---------------- 1. Voz: limpeza leve e equalização ----------------
const VO_FILTER = [
  "highpass=f=75",
  "equalizer=f=280:t=q:w=1.1:g=-2",     // tira um pouco de "caixa"
  "equalizer=f=4200:t=q:w=1.4:g=1.5",   // presença/inteligibilidade
  "acompressor=threshold=-22dB:ratio=2.2:attack=8:release=120:makeup=1.5",
].join(",");
// cada voz é tratada e normalizada separadamente (dupla masculina/feminina no mesmo volume)
const VOICES = C.FILES.voices ?? { v: { audio: C.FILES.voice, transcript: C.FILES.transcript } };
const FIRST = Object.keys(VOICES)[0];
const VO_TARGET = L.voiceLufs; // LUFS de cada voz antes do master
const voTrack = new Float32Array(N);
const FADE = Math.round(0.008 * SR);
const voLog = [];
for (const [k, v] of Object.entries(VOICES)) {
  const vo = decode(P(v.audio), VO_FILTER, 1);
  const track = new Float32Array(N);
  for (const seg of T.vo.filter((s) => (s.v ?? FIRST) === k)) {
    const a = Math.round(seg.src[0] * SR), b = Math.round(seg.src[1] * SR), at = Math.round(seg.at * SR);
    const len = b - a;
    for (let i = 0; i < len; i++) {
      let g = 1;
      if (i < FADE) g = i / FADE; else if (i > len - FADE) g = (len - i) / FADE;
      const o = at + i;
      if (o < N && a + i < vo.length) track[o] += vo[a + i] * g;
    }
  }
  wav(join(TMP, "vo_raw_" + k + ".wav"), [track]);
  const I = ebur(join(TMP, "vo_raw_" + k + ".wav")).I;
  const gain = dbToLin(VO_TARGET - I);
  for (let i = 0; i < N; i++) voTrack[i] += track[i] * gain;
  voLog.push(k + " " + I.toFixed(1));
}
wav(P("assets/audio/vo_edit.wav"), [voTrack]);

// ---------------- 2. Música do show: versão cheia e versão "carved" (abre espaço para a voz) ----------------
const SHOW_FILE = P(C.FILES.music);
const fullL = decode(SHOW_FILE, "pan=stereo|c0=c0|c1=c1", 2);
const carvedL = decode(SHOW_FILE, "highpass=f=110,equalizer=f=350:t=q:w=1:g=-2,equalizer=f=1300:t=q:w=1.2:g=-3,equalizer=f=2800:t=q:w=1.3:g=-6", 2);
const showI = ebur(SHOW_FILE).I;
const bedNorm = dbToLin(-14.5 - showI);

function bedSample(arr, srcT, ch) {
  const idx = Math.round(srcT * SR) * 2 + ch;
  return idx >= 0 && idx < arr.length ? arr[idx] : 0;
}

// envelope de ganho (dB) e mistura carved (0..1)
const voiceMask = new Uint8Array(N);
for (const seg of T.vo) {
  const a = Math.max(0, Math.round((seg.at - 0.12) * SR));
  const b = Math.min(N, Math.round((seg.at + seg.src[1] - seg.src[0] + 0.25) * SR));
  for (let i = a; i < b; i++) voiceMask[i] = 1;
}
// fecha buracos curtos (< 0.7 s) entre frases para a música não "bombear"
{
  let i = 0;
  while (i < N) {
    if (voiceMask[i]) { i++; continue; }
    let j = i; while (j < N && !voiceMask[j]) j++;
    if (i > 0 && j < N && (j - i) / SR < 0.7) for (let k = i; k < j; k++) voiceMask[k] = 1;
    i = j;
  }
}
const S = T.show;
const target = (t, i) => {
  // [dB, carved]
  if (S && t >= S.in - 0.02 && t < S.out) return [L.show, 0];       // banda em destaque
  if (t >= L.endFrom) return [L.end, 0];                             // cartela final
  if (voiceMask[i]) return [L.underVoice, 1];                        // sob a voz
  if (t < L.hook[0]) return [L.hook[1], 0.2];                        // gancho
  return [L.breath, 0.5];                                            // respiros
};
const gEnv = new Float32Array(N), cEnv = new Float32Array(N);
{
  let g = -30, c = 1;
  const attack = 1 - Math.exp(-1 / (0.06 * SR)), release = 1 - Math.exp(-1 / (0.28 * SR));
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const [tg, tc] = target(t, i);
    const k = tg < g ? attack : release;
    g += (tg - g) * k;
    c += (tc - c) * release;
    gEnv[i] = g; cEnv[i] = c;
  }
}
// entrada da música no início e fade final
const bedL = new Float32Array(N), bedR = new Float32Array(N);
const XF = 0.06; // crossfade da emenda (s)
for (let i = 0; i < N; i++) {
  const t = i / SR;
  let l = 0, r = 0;
  for (let s = 0; s < T.bed.length; s++) {
    const seg = T.bed[s];
    const next = T.bed[s + 1];
    const segEnd = next ? next.at : T.duration;
    let w = 0;
    if (t >= seg.at - (s > 0 ? XF : 0) && t < segEnd + (next ? XF : 0)) {
      w = 1;
      if (s > 0 && t < seg.at + XF) w = Math.sin(((t - (seg.at - XF)) / (2 * XF)) * Math.PI / 2);
      if (next && t > segEnd - XF) w = Math.cos(((t - (segEnd - XF)) / (2 * XF)) * Math.PI / 2);
      w = Math.max(0, Math.min(1, w));
    }
    if (!w) continue;
    const st = t - seg.at + seg.src;
    const c = cEnv[i];
    for (let ch = 0; ch < 2; ch++) {
      const v = (bedSample(fullL, st, ch) * (1 - c) + bedSample(carvedL, st, ch) * c) * w;
      if (ch === 0) l += v; else r += v;
    }
  }
  let fade = 1;
  if (t < L.fadeIn) fade = t / L.fadeIn;
  if (t > T.duration - L.fadeOut) fade = Math.max(0, (T.duration - t) / L.fadeOut) ** 1.5;
  const g = dbToLin(gEnv[i]) * bedNorm * fade;
  bedL[i] = l * g; bedR[i] = r * g;
}

// ---------------- 3. Efeitos sonoros sintetizados (determinísticos) ----------------
let seed = 20261018;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function biquad(type, f, q) {
  const w = 2 * Math.PI * f / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === "lp") { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  else if (type === "hp") { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al;
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function runFilter(state, c, x) {
  const y = c[0] * x + c[1] * state[0] + c[2] * state[1] - c[3] * state[2] - c[4] * state[3];
  state[1] = state[0]; state[0] = x; state[3] = state[2]; state[2] = y; return y;
}
const sfxL = new Float32Array(N), sfxR = new Float32Array(N);
function addSfx(at, buf, db, pan = 0) {
  const g = dbToLin(db), o = Math.round(at * SR);
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < buf.length; i++) { const k = o + i; if (k >= 0 && k < N) { sfxL[k] += buf[i] * g * gl * 1.414; sfxR[k] += buf[i] * g * gr * 1.414; } }
}
const norm = (b) => { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); for (let i = 0; i < b.length; i++) b[i] /= m || 1; return b; };
function whoosh(dur, f0, f1, shape = "rise-fall") {
  const n = Math.round(dur * SR), out = new Float32Array(n), st = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const f = f0 * Math.pow(f1 / f0, p);
    const c = biquad("bp", f, 0.9);
    const env = shape === "rise" ? Math.pow(p, 2.2) : Math.sin(Math.PI * Math.pow(p, 0.7)) ** 2;
    out[i] = runFilter(st, c, rnd() * 2 - 1) * env;
  }
  return norm(out);
}
function impact(dur = 0.6) {
  const n = Math.round(dur * SR), out = new Float32Array(n), st = [0, 0, 0, 0];
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 38 + 90 * Math.exp(-t * 18);
    ph += 2 * Math.PI * f / SR;
    const body = Math.sin(ph) * Math.exp(-t * 6.5);
    const click = runFilter(st, biquad("lp", 2400, 0.7), rnd() * 2 - 1) * Math.exp(-t * 55) * 0.6;
    out[i] = body + click;
  }
  return norm(out);
}
function tick(f = 1800) {
  const n = Math.round(0.07 * SR), out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (f * (1 - 0.35 * t / 0.07)) / SR; out[i] = Math.sin(ph) * Math.exp(-t * 70); }
  return norm(out);
}
function pop() {
  const n = Math.round(0.12 * SR), out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (520 + 700 * Math.exp(-t * 40)) / SR; out[i] = Math.sin(ph) * Math.exp(-t * 32); }
  return norm(out);
}
function riser(dur) {
  const n = Math.round(dur * SR), out = new Float32Array(n), st = [0, 0, 0, 0];
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const c = biquad("bp", 400 * Math.pow(12, p), 1.2);
    ph += 2 * Math.PI * (180 * Math.pow(4, p)) / SR;
    out[i] = (runFilter(st, c, rnd() * 2 - 1) * 0.8 + Math.sin(ph) * 0.15) * Math.pow(p, 2.5);
  }
  return norm(out);
}
function shimmer(dur) {
  const n = Math.round(dur * SR), out = new Float32Array(n), st = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const x = runFilter(st, biquad("hp", 5000, 0.7), rnd() * 2 - 1);
    out[i] = x * Math.sin(Math.PI * p) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 22 * p));
  }
  return norm(out);
}

// ---- efeitos de instrumento (afinar pelo tom da música: tools/key.mjs) ----
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz
// violão: dedilhado Karplus-Strong (cordas abafadas leve), de baixo pra cima
function strum(midis = [44, 51, 56, 59, 63, 68], dur = 1.3, gap = 0.014) {
  const n = Math.round(dur * SR), out = new Float32Array(n);
  midis.forEach((m, k) => {
    const L = Math.max(2, Math.round(SR / NOTE(m))), d = new Float32Array(L);
    for (let i = 0; i < L; i++) d[i] = rnd() * 2 - 1;
    const o = Math.round(k * gap * SR);
    for (let i = 0, p = 0; o + i < n; i++, p = (p + 1) % L) {
      const y = d[p]; d[p] = 0.4985 * (d[p] + d[(p + 1) % L]);
      out[o + i] += y * (1 - k * 0.06);
    }
  });
  for (let i = 0; i < n; i++) out[i] *= Math.min(1, (n - i) / (0.25 * SR));
  return norm(out);
}
// cajón: grave (tom que cai) + estalo (ruído agudo)
function cajon(kind = "bass") {
  const n = Math.round(0.45 * SR), out = new Float32Array(n), st = [0, 0, 0, 0], st2 = [0, 0, 0, 0];
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += 2 * Math.PI * (62 + 70 * Math.exp(-t * 30)) / SR;
    const body = Math.sin(ph) * Math.exp(-t * (kind === "bass" ? 11 : 22));
    const slap = runFilter(st, biquad("bp", 2600, 1.1), rnd() * 2 - 1) * Math.exp(-t * 45);
    const thud = runFilter(st2, biquad("lp", 380, 0.7), rnd() * 2 - 1) * Math.exp(-t * 28);
    out[i] = kind === "bass" ? body + thud * 0.5 + slap * 0.25 : body * 0.35 + slap + thud * 0.2;
  }
  return norm(out);
}
// gaita: acorde com 2 palhetas levemente desafinadas (musette), fole com ataque e soltura
function gaita(midis = [56, 59, 63, 68], dur = 0.6, att = 0.04) {
  const n = Math.round(dur * SR), out = new Float32Array(n), st = [0, 0, 0, 0];
  const lp = biquad("lp", 3200, 0.7);
  const ph = midis.flatMap(() => [0, 0]);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    midis.forEach((m, k) => {
      [-1.6, 1.6].forEach((det, j) => {
        const idx = k * 2 + j;
        ph[idx] += 2 * Math.PI * (NOTE(m) + det) / SR;
        for (let h = 1; h <= 6; h++) s += Math.sin(ph[idx] * h) / (h * (h % 2 ? 1 : 1.6));
      });
    });
    const env = Math.min(1, t / att) * Math.min(1, (dur - t) / 0.18);
    out[i] = runFilter(st, lp, s) * env;
  }
  return norm(out);
}

// amostra gravada (wav/mp3) → mono no SR do projeto; o: { from: s, dur: s, fadeOut: s, rate: velocidade (muda o tom) }
function sample(file, o = {}) {
  const r = spawnSync("ffmpeg", ["-v", "error", ...(o.from ? ["-ss", String(o.from)] : []), ...(o.dur ? ["-t", String(o.dur)] : []), "-i", P(file),
    "-af", (o.rate ? `asetrate=${SR * o.rate},` : "") + `aresample=${SR}`, "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  const b = r.stdout, out = new Float32Array(b.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = b.readFloatLE(i * 4);
  const fo = Math.round((o.fadeOut ?? 0.05) * SR);
  for (let i = 0; i < fo && i < out.length; i++) out[out.length - 1 - i] *= i / fo;
  return norm(out);
}
const cues = C.SFX(T.sync, S, { whoosh, impact, tick, pop, riser, shimmer, strum, cajon, gaita, sample });
for (const [at, buf, db, pan] of cues) addSfx(at, buf, db, pan);
wav(P("assets/audio/sfx.wav"), [sfxL, sfxR]);

// ---------------- 4. Mix e master ----------------
const mixL = new Float32Array(N), mixR = new Float32Array(N);
for (let i = 0; i < N; i++) { mixL[i] = voTrack[i] + bedL[i] + sfxL[i]; mixR[i] = voTrack[i] + bedR[i] + sfxR[i]; }
wav(join(TMP, "mix.wav"), [mixL, mixR]);
// teto de pico (LEVELS.tp, padrão −1,5 dBFS); baixar se o render avisar "Audio lowered … −1 dBTP" (picos do AAC)
const TPK = (C.LEVELS && C.LEVELS.tp) ?? -1.5;
const LIM = Math.pow(10, TPK / 20).toFixed(3);
// loudnorm em 2 passes (linear: só ganho, sem compressão) + limitador de pico
const pass1 = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", join(TMP, "mix.wav"), "-af", `loudnorm=I=-14:TP=${TPK}:LRA=11:print_format=json`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
const m = JSON.parse(pass1.slice(pass1.lastIndexOf("{"), pass1.lastIndexOf("}") + 1));
ff(["-i", join(TMP, "mix.wav"), "-af",
  `loudnorm=I=-14:TP=${TPK}:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,alimiter=limit=${LIM}:attack=3:release=60:level=false`,
  "-ar", String(SR), "-c:a", "pcm_s24le", P("assets/audio/master.wav")]);
const fin = ebur(P("assets/audio/master.wav"));
console.log(`vozes (LUFS antes): ${voLog.join(", ")} -> ${VO_TARGET}; show: ${showI.toFixed(1)} LUFS; master: I=${fin.I} LUFS, pico=${fin.tp} dBFS`);
