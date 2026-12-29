import { registerHooks } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@capacitor/core") {
      return {
        shortCircuit: true,
        url: "data:text/javascript," + encodeURIComponent(
          "export function registerPlugin() { return new Proxy({}, { get: () => async () => { throw new Error('Capacitor stub'); } }); }"
        ),
      };
    }

    if (specifier.startsWith("@/")) {
      const base = path.join(repoRoot, "src", specifier.slice(2));
      for (const ext of ["", ".ts", ".tsx", ".js", ".mjs"]) {
        if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
          return { shortCircuit: true, url: pathToFileURL(base + ext).href };
        }
      }
    }

    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      if (!fs.existsSync(base) || fs.statSync(base).isDirectory()) {
        for (const ext of [".ts", ".tsx", ".js", ".mjs"]) {
          if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
            return { shortCircuit: true, url: pathToFileURL(base + ext).href };
          }
        }
      }
    }

    return nextResolve(specifier, context);
  },
});
