// Monta um Story a partir da pasta dele: story.json + scene.html + scene.js (+ audio.json para o som).
// Uso (em 03_motion/hyperframes): node _story-kit/build.mjs <pasta-do-story>
// story.json: { "D": 15, "seed": 7, "end": { "a": "...", "b": "...", "hint": "..." } | null }
// scene.html: marcação dentro do #stage (vídeos com class="clip" e data-start etc. — nunca dentro de outro data-start)
// scene.js:   código com acesso a tl, sk, D, $, $$ (o kit já pôs a mata, folhas e poeira)
import fs from "node:fs";
import path from "node:path";
const KIT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const dir = path.resolve(process.argv[2]);
const S = JSON.parse(fs.readFileSync(path.join(dir, "story.json"), "utf8"));
const scene = fs.readFileSync(path.join(dir, "scene.html"), "utf8");
const code = fs.readFileSync(path.join(dir, "scene.js"), "utf8");
const D = S.D;
const WA = `<svg width="64" height="64" viewBox="0 0 64 64"><path d="M32 4C16.5 4 4 16.3 4 31.5c0 5.4 1.6 10.4 4.3 14.6L5 60l14.4-3.7c3.8 2 8.1 3.2 12.6 3.2 15.5 0 28-12.3 28-27.5S47.5 4 32 4z" fill="#0b2a17"/><path d="M45.2 38.6c-.7-.4-4.2-2.1-4.9-2.3-.7-.3-1.1-.4-1.6.4-.5.7-1.8 2.3-2.2 2.7-.4.5-.8.5-1.5.2-.7-.4-3-1.1-5.7-3.5-2.1-1.9-3.5-4.2-3.9-4.9-.4-.7 0-1.1.3-1.5.3-.3.7-.8 1.1-1.2.4-.4.5-.7.7-1.2.2-.5.1-.9 0-1.3-.2-.4-1.6-3.8-2.2-5.2-.6-1.4-1.2-1.2-1.6-1.2h-1.4c-.5 0-1.3.2-1.9.9-.7.7-2.5 2.4-2.5 5.9s2.6 6.9 2.9 7.3c.4.5 5.1 7.8 12.4 10.9 1.7.7 3.1 1.2 4.1 1.5 1.7.6 3.3.5 4.6.3 1.4-.2 4.2-1.7 4.8-3.4.6-1.7.6-3.1.4-3.4-.2-.3-.6-.5-1.3-.8z" fill="#25d366"/></svg>`;
const E = S.end === null ? null : { a: "fala com a gente", b: "chama no whats", hint: "", ...(S.end || {}) };
const endHtml = !E ? "" : `
      <div id="end">
        <div id="endPanel">
          <img id="endLogo" class="o" src="assets/brand/logo.png" alt="Your Band" />
          <div class="row o" id="eA" style="top: 800px"><span class="tx" style="font-size: ${E.aSize || 96}px">${E.a}</span></div>
          <div class="row" style="top: 930px"><span class="pl o" id="eB" style="font-size: ${E.bSize || 104}px">${E.b}</span></div>
          <div class="endWpp o" id="eWpp" style="top: 1135px"><div>${WA}(00) 00000-0000</div></div>
          <div class="endIg o" id="eIg" style="top: 1290px">@your_band · <b>yourband.example</b></div>
          ${E.hint ? `<div class="hint o" id="eHint" style="top: 1420px">${E.hint}</div>` : ""}
        </div>
      </div>`;
const html = `<!doctype html>
<!-- ${S.title || path.basename(dir)} — Story (1080x1920, 30 fps, ${D} s). Gerado por _story-kit/build.mjs: editar scene.html / scene.js / story.json. -->
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <script src="lib/story-kit.js"></script>
    <link rel="stylesheet" href="lib/story.css" />
    ${S.css ? `<style>${S.css}</style>` : ""}
    ${fs.existsSync(path.join(dir, "scene.css")) ? `<link rel="stylesheet" href="scene.css" />` : ""}
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920" data-fps="30">
      <audio id="master" src="assets/audio/master.wav" data-start="0" data-duration="${D}" data-track-index="20" data-volume="1"></audio>
      <div id="cam"></div>
      <div id="stage">
${scene}
      </div>${endHtml}
      <div id="over" style="position: absolute; inset: 0; pointer-events: none"></div>
    </div>
    <script>
      (function () {
        const D = ${D};
        const tl = gsap.timeline({ paused: true });
        window.__timelines = window.__timelines || {};
        window.__timelines["main"] = tl;
        const sk = SK(tl, { D, seed: ${S.seed || 7} });
        const $ = sk.$, $$ = sk.$$, IR = sk.IR;
        sk.splitWords();
${code}
        tl.set({}, {}, D);
      })();
    </script>
  </body>
</html>
`;
fs.writeFileSync(path.join(dir, "index.html"), html);
// cópias do kit (lib, fontes, marca) + mídias referenciadas
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); if (!fs.existsSync(b) || fs.statSync(a).mtimeMs > fs.statSync(b).mtimeMs || fs.statSync(a).size !== fs.statSync(b).size) fs.copyFileSync(a, b); };
for (const f of ["lib/story-kit.js", "lib/story.css"]) cp(path.join(KIT, f), path.join(dir, f));
for (const f of fs.readdirSync(path.join(KIT, "assets/fonts"))) cp(path.join(KIT, "assets/fonts", f), path.join(dir, "assets/fonts", f));
for (const f of ["mata_limpa.png", "logo.png"]) cp(path.join(KIT, "assets/brand", f), path.join(dir, "assets/brand", f));
const refs = new Set([...(scene + code + (S.css || "")).matchAll(/(media\/[\w.-]+|assets\/(?:inst|fotos|stills)\/[\w.-]+)/g)].map((m) => m[1]));
for (const r of refs) { const src = path.join(KIT, r); if (fs.existsSync(src)) cp(src, path.join(dir, r)); else if (!fs.existsSync(path.join(dir, r))) console.warn("faltando: " + r); }
if (!fs.existsSync(path.join(dir, "hyperframes.json"))) {
  fs.writeFileSync(path.join(dir, "hyperframes.json"), JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", paths: { assets: "assets" }, media: { autoProxy: true } }, null, 2));
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ id: path.basename(dir), name: path.basename(dir) }, null, 2));
}
console.log(`index.html (${D} s) + ${refs.size} mídias → ${path.basename(dir)}`);
