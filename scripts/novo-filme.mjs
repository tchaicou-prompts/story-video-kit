// Cria um filme novo a partir do modelo.  Uso (na pasta 03_motion/hyperframes):
//   node _modelo-filme/scripts/novo-filme.mjs <slug>
// Copia lib/, scripts/, tools/, fontes, logo, esqueleto (index.html) e roteiro.config.mjs em branco.
import { cpSync, existsSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MODELO = join(dirname(fileURLToPath(import.meta.url)), "..");
const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("uso: node _modelo-filme/scripts/novo-filme.mjs <slug-em-kebab-case>");
  process.exit(1);
}
const DEST = join(MODELO, "..", slug);
if (existsSync(DEST)) {
  console.error("já existe: " + DEST);
  process.exit(1);
}
const skip = ["renders", ".hyperframes", ".build-audio", "node_modules", "assets/exemplo", "README.md"];
cpSync(MODELO, DEST, {
  recursive: true,
  filter: (src) => !skip.some((s) => src.replace(/\\/g, "/").includes("/_modelo-filme/" + s)),
});
rmSync(join(DEST, "scripts", "novo-filme.mjs"));
for (const d of ["assets/audio", "assets/site", "assets/stills", "assets/show", "data"]) mkdirSync(join(DEST, d), { recursive: true });
const pkg = JSON.parse(readFileSync(join(DEST, "package.json"), "utf8"));
pkg.name = slug;
writeFileSync(join(DEST, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
writeFileSync(join(DEST, "meta.json"), JSON.stringify({ id: slug, name: slug }, null, 2) + "\n");
console.log("filme criado em " + DEST);
console.log("próximo: copiar materiais para assets/, preencher roteiro.config.mjs, trocar a seção CENAS do index.html");
