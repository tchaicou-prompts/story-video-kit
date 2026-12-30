// Mixa o som de um Story → <pasta>/assets/audio/master.wav (48 kHz, −14 LUFS, pico ≤ tp).
// Uso: node _story-kit/mix.mjs <pasta-do-story>   (lê <pasta>/audio.json; caminhos relativos ao _story-kit)
// audio.json: { "D": 15, "tracks": [ { "src": "music/mala.wav", "in": 30.3, "at": 0, "dur": 15, "gain": 0, "fi": 0.05, "fo": 0.8 } ],
//               "sfx": [ { "f": "whoosh.mp3", "at": 1.2, "gain": -18 } ], "lufs": -14, "tp": -2.6 }
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
const KIT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const dir = path.resolve(process.argv[2]);
const A = JSON.parse(fs.readFileSync(path.join(dir, "audio.json"), "utf8"));
const D = A.D, lufs = A.lufs ?? -14, tp = A.tp ?? -2.6;
const ins = [], fl = [];
let n = 0;
for (const t of A.tracks || []) {
  ins.push("-i", path.join(KIT, t.src));
  const dur = t.dur, fi = t.fi ?? 0.03, fo = t.fo ?? 0.05, at = Math.round((t.at || 0) * 1000);
  let f = `[${n}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=start=${t.in}:duration=${dur},asetpts=PTS-STARTPTS`;
  if (fi > 0) f += `,afade=t=in:st=0:d=${fi}`;
  if (fo > 0) f += `,afade=t=out:st=${(dur - fo).toFixed(3)}:d=${fo}`;
  if (t.hp) f += `,highpass=f=${t.hp}`;
  if (t.lp) f += `,lowpass=f=${t.lp}`;
  f += `,volume=${t.gain || 0}dB,adelay=${at}|${at}[a${n}]`;
  fl.push(f); n++;
}
for (const s of A.sfx || []) {
  ins.push("-i", path.join(KIT, "assets/sfx", s.f));
  const at = Math.round(s.at * 1000);
  fl.push(`[${n}:a]aformat=sample_rates=48000:channel_layouts=stereo,${s.rate ? `asetrate=${Math.round(48000 * s.rate)},aresample=48000,` : ""}volume=${s.gain ?? -18}dB,adelay=${at}|${at}[a${n}]`);
  n++;
}
fl.push(`${Array.from({ length: n }, (_, i) => `[a${i}]`).join("")}amix=inputs=${n}:normalize=0:duration=longest,apad,atrim=0:${D}[mix]`);
const out = path.join(dir, "assets/audio");
fs.mkdirSync(out, { recursive: true });
const raw = path.join(out, "mix_raw.wav");
execFileSync("ffmpeg", ["-v", "error", "-y", ...ins, "-filter_complex", fl.join(";"), "-map", "[mix]", "-ar", "48000", "-c:a", "pcm_s24le", raw]);
const meas = (f) => { const e = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr; return +((e.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop() || "I: -14").replace(/[^-\d.]/g, ""); };
// ganho + limitador (true peak) em 2 passadas, para cair em −14 LUFS sem estourar o teto
let g = lufs - meas(raw);
const lim = Math.pow(10, (tp - 0.3) / 20).toFixed(4);
const fin = path.join(out, "master.wav");
for (let k = 0; k < 3; k++) {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-af", `volume=${g.toFixed(2)}dB,aresample=192000,alimiter=limit=${lim}:attack=1:release=60:level=false,aresample=48000`, "-c:a", "pcm_s16le", fin]);
  const d = lufs - meas(fin); if (Math.abs(d) < 0.25) break; g += d;
}
const chk = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", path.join(out, "master.wav"), "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr;
console.log("master.wav", D + " s", (String(chk).match(/I:\s+[-\d.]+ LUFS/g) || []).pop(), (String(chk).match(/Peak:\s+[-\d.]+ dBFS/g) || []).pop());
