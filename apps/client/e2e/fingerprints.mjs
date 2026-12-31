// Empreinte et taille de chaque capture, pour comparer deux machines sans échanger les images.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL(".candidates", import.meta.url).pathname;
const lines = readdirSync(root, { recursive: true })
  .filter((file) => file.endsWith(".png"))
  .sort()
  .map((file) => {
    const png = readFileSync(join(root, file));
    const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
    return `${file} ${size} ${createHash("sha256").update(png).digest("hex").slice(0, 12)}`;
  });

// Dans GitHub Actions, l'annotation se lit sans ouvrir le journal
console.log(process.env.GITHUB_ACTIONS ? `::notice title=Empreintes::${lines.join("%0A")}` : lines.join("\n"));
