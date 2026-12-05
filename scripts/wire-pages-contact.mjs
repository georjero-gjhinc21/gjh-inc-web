import { readFile, rename, writeFile } from "node:fs/promises";
import ts from "typescript";

const worker = new URL("../.vercel/output/static/_worker.js/", import.meta.url);
const entry = new URL("index.js", worker);
const nextEntry = new URL("next-pages-index.js", worker);
for (const name of ["contact", "zoho-intake"]) {
  const source = new URL(`../functions/api/${name}.ts`, import.meta.url);
  const output = ts.transpileModule(await readFile(source, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      rewriteRelativeImportExtensions: true,
    },
  }).outputText;
  await writeFile(new URL(`${name}.js`, worker), output);
}

await rename(entry, nextEntry);
await writeFile(entry, `import next from "./next-pages-index.js";
import { onRequestPost } from "./contact.js";

export default {
  ...next,
  fetch(request, env, ctx) {
    if (request.method === "POST" && new URL(request.url).pathname === "/api/contact") {
      return onRequestPost({ request, env, defer: (task) => ctx.waitUntil(task) });
    }
    return next.fetch(request, env, ctx);
  },
};
`);
