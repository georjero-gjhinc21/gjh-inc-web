import { readFile, rename, writeFile } from "node:fs/promises";
import ts from "typescript";

const worker = new URL("../.vercel/output/static/_worker.js/", import.meta.url);
const entry = new URL("index.js", worker);
const nextEntry = new URL("next-pages-index.js", worker);
const contactSource = new URL("../functions/api/contact.ts", import.meta.url);

const contact = ts.transpileModule(await readFile(contactSource, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;

await writeFile(new URL("contact.js", worker), contact);
await rename(entry, nextEntry);
await writeFile(entry, `import next from "./next-pages-index.js";
import { onRequestPost } from "./contact.js";

export default {
  ...next,
  fetch(request, env, ctx) {
    if (request.method === "POST" && new URL(request.url).pathname === "/api/contact") {
      return onRequestPost({ request, env });
    }
    return next.fetch(request, env, ctx);
  },
};
`);
