// Tempos das frases cantadas (sem imprimir a letra): node frases.mjs <transcript.json> <offset_s> [palavra-chave ...]
// Saída: início/fim de cada frase (pausa > 0,35 s separa frases) no tempo da MÚSICA, nº de palavras,
// e os instantes em que cada palavra-chave aparece (só o instante, nunca o texto ao redor).
import fs from "node:fs";
const [file, off = "0", ...keys] = process.argv.slice(2);
const raw = JSON.parse(fs.readFileSync(file, "utf8"));
const W = (Array.isArray(raw) ? raw : raw.words || raw.segments?.flatMap((s) => s.words) || []).map((w) => ({ t: +(w.start ?? w.s), e: +(w.end ?? w.e), w: String(w.text ?? w.word ?? "").toLowerCase() }));
const o = +off, P = [];
let cur = null;
for (const w of W) {
  if (!cur || w.t - cur.e > 0.35) { if (cur) P.push(cur); cur = { s: w.t, e: w.e, n: 1 }; } else { cur.e = w.e; cur.n++; }
}
if (cur) P.push(cur);
console.log("frases (tempo na música):");
P.forEach((p, i) => console.log(`  ${i + 1}. ${(p.s + o).toFixed(2)} → ${(p.e + o).toFixed(2)}  (${p.n} palavras)`));
for (const k of keys) {
  const hits = W.filter((w) => w.w.replace(/[^a-zà-ú0-9-]/gi, "").includes(k.toLowerCase())).map((w) => (w.t + o).toFixed(2));
  console.log(`palavra "${k}": ${hits.join(", ") || "—"}`);
}
