// Gera index.html a partir de templates/index.html.tpl trocando {{expressão}} pelos tempos do filme
// (S = marcas, P = trechos da voz, SH = show, D = duração) — para os data-start dos vídeos acompanharem a narração.
// Uso: node scripts/timing.mjs && node scripts/build-html.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const T = JSON.parse(readFileSync(join(ROOT, "data/timing.json"), "utf8"));
const S = T.sync, P = T.pieces, SH = T.show, D = T.duration;
const src = readFileSync(join(ROOT, "templates/index.html.tpl"), "utf8");
let n = 0;
const out = src.replace(/\{\{([A-Za-z][^}]*)\}\}/g, (_, e) => {
  n++;
  const v = Function("S", "P", "SH", "D", "return (" + e + ");")(S, P, SH, D);
  if (typeof v !== "number" || Number.isNaN(v)) throw new Error("expressão inválida: " + e);
  return String(+v.toFixed(3));
});
// o comentário vai depois do doctype (antes dele o arquivo vira "fragmento" para o HyperFrames)
writeFileSync(join(ROOT, "index.html"), out.replace("<!doctype html>", "<!doctype html>\n<!-- GERADO por scripts/build-html.mjs a partir de templates/index.html.tpl: edite o modelo -->"));
console.log("index.html gerado (" + n + " tempos)");
