import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "dist");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const item of ["index.html", "styles", "scripts", "data", "assets"]) {
  await cp(resolve(root, item), resolve(output, item), { recursive: true });
}
console.log(`Club site built to ${output}`);
