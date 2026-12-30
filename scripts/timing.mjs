// Fonte única de tempos do filme (genérico). Lê ../roteiro.config.mjs.
// Gera data/timing.json (para o mix de áudio) e data/timing.js (window.CP_TIMING, lido pela composição).
// Uso: node scripts/timing.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const C = await import(pathToFileURL(join(ROOT, "roteiro.config.mjs")).href);
const { VO, SHOW = null, BED = [], GRIDS = [], DURATION, CAPTIONS = [], SYNC = {} } = C;
// vozes: FILES.voices = { chave: { audio, transcript } } (dupla masculina/feminina) ou FILES.voice + FILES.transcript (uma voz)
const VOICES = C.FILES.voices ?? { v: { audio: C.FILES.voice, transcript: C.FILES.transcript } };
const FIRST = Object.keys(VOICES)[0];
const wordsBy = Object.fromEntries(Object.entries(VOICES).map(([k, v]) => [k, JSON.parse(readFileSync(join(ROOT, v.transcript), "utf8"))]));

// ---- batidas da trilha no tempo do filme ----
function srcBeats(from, to) {
  const out = [];
  for (const [w0, bpm, first] of GRIDS) {
    const P = 60 / bpm;
    for (let t = first; t < w0 + 4; t += P) if (t >= w0 && t >= from && t < to) out.push(t);
  }
  return out;
}
const beats = [];
for (const seg of BED) {
  const len = seg.until - seg.at;
  for (const b of srcBeats(seg.src, seg.src + len)) beats.push(+(b - seg.src + seg.at).toFixed(3));
}
beats.sort((a, b) => a - b);

// ---- palavras no tempo do filme (cada palavra vai para o trecho que contém seu meio) ----
const outWords = [];
for (const [k, words] of Object.entries(wordsBy)) for (const w of words) {
  const mid = (w.start + w.end) / 2;
  const mine = VO.filter((s) => (s.v ?? FIRST) === k);
  // 1º pelo meio da palavra; se o ASR deslocou a borda, pela maior sobreposição (> 50 ms) com o trecho
  let seg = mine.find((s) => mid >= s.src[0] && mid < s.src[1]);
  if (!seg) {
    const ov = (s) => Math.min(w.end, s.src[1]) - Math.max(w.start, s.src[0]);
    const best = mine.reduce((p, s) => (ov(s) > (p ? ov(p) : 0) ? s : p), null);
    if (best && ov(best) > 0.05 && ov(best) / (w.end - w.start) >= 0.4) seg = best;
  }
  if (!seg) continue;
  const d = seg.at - seg.src[0];
  outWords.push({ text: w.text, seg: seg.id, start: +(Math.max(w.start, seg.src[0]) + d).toFixed(3), end: +(Math.min(w.end, seg.src[1]) + d).toFixed(3) });
}
outWords.sort((a, b) => a.start - b.start);
const W = (txt, after = 0) => {
  const clean = (s) => s.toLowerCase().replace(/[^\p{L}]/gu, "");
  const hit = outWords.find((w) => w.start >= after - 0.3 && clean(w.text) === clean(txt));
  if (!hit) throw new Error("palavra não encontrada: " + txt + " (depois de " + after + " s)");
  return hit.start;
};

// ---- legendas: começam na 1ª palavra e terminam 0,45 s após a última, sem invadir a próxima ----
// sequencial: cada bloco procura a 1ª palavra depois do bloco anterior (tolerância de 0,3 s no "a partir de")
const clean = (s) => s.toLowerCase().replace(/[^\p{L}\d]/gu, "");
let lastIdx = -1;
const captions = CAPTIONS.map(([text, first, after, hl]) => {
  const idx = outWords.findIndex((w, i) => i > lastIdx && w.start >= after - 0.3 && clean(w.text) === clean(first));
  if (idx < 0) throw new Error("legenda: palavra não encontrada: " + first + " (bloco: " + text + ")");
  lastIdx = idx;
  return { text, start: outWords[idx].start, hl };
});
for (let i = 0; i < captions.length; i++) {
  const c = captions[i];
  const next = captions[i + 1];
  const nWords = c.text.split(/\s+/).length;
  const idx = outWords.findIndex((w) => w.start === c.start);
  const lastWordEnd = outWords[Math.min(idx + nWords - 1, outWords.length - 1)].end;
  let end = lastWordEnd + 0.45;
  if (next && end > next.start - 0.04) end = next.start - 0.04;
  if (SHOW && c.start < SHOW.in && end > SHOW.in - 0.2) end = SHOW.in - 0.2; // o show assume a tela
  c.end = +end.toFixed(3);
}

// ---- marcas de sincronia usadas pelo motion ----
const sync = Object.fromEntries(Object.entries(SYNC).map(([k, [word, after]]) => [k, W(word, after)]));

const data = { duration: DURATION, vo: VO, bed: BED, show: SHOW, beats, words: outWords, captions, sync };
mkdirSync(join(ROOT, "data"), { recursive: true });
writeFileSync(join(ROOT, "data/timing.json"), JSON.stringify(data, null, 1));
writeFileSync(join(ROOT, "data/timing.js"), "window.CP_TIMING = " + JSON.stringify(data) + ";\n");
console.log("legendas:", captions.length, "batidas:", beats.length);
for (const [k, v] of Object.entries(sync)) process.stdout.write(`${k}=${v} `);
console.log();
