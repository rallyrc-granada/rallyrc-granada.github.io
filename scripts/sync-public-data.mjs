import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(root, "data/site-data.json");
const endpoint = process.env.CHAMPIONSHIP_PUBLIC_DATA_URL;

if (!endpoint) {
  console.log("CHAMPIONSHIP_PUBLIC_DATA_URL is not configured; keeping the committed fallback feed.");
  process.exit(0);
}

const response = await fetch(endpoint, { redirect: "follow", signal: AbortSignal.timeout(30_000) });
if (!response.ok) throw new Error(`Public feed returned HTTP ${response.status}`);
const data = await response.json();
if (!data || data.ok !== true || !Array.isArray(data.calendario) ||
    !Array.isArray(data.archivo) || !data.campeonatoActivo) {
  throw new Error("Public feed is missing required fields; keeping the last published data.");
}
const normalized = JSON.stringify(data, null, 2) + "\n";
await writeFile(target, normalized, "utf8");
console.log(`Synchronized public data generated at ${data.generatedAt || "unknown"}`);
