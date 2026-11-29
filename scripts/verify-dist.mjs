import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function main() {
  if (!fs.existsSync(DIST)) {
    throw new Error("dist/ does not exist. Run npm run build first.");
  }

  const allFiles = walkFiles(DIST);
  const mapFiles = allFiles.filter((f) => f.endsWith(".map"));
  if (mapFiles.length > 0) {
    throw new Error(`Source maps found in dist/: ${mapFiles.join(", ")}`);
  }

  const robotsPath = path.join(DIST, "robots.txt");
  const trapPath = path.join(DIST, "super_secret_unencrypted_album.html");
  const indexPath = path.join(DIST, "index.html");
  if (!fs.existsSync(robotsPath)) throw new Error("Missing dist/robots.txt");
  if (!fs.existsSync(trapPath)) throw new Error("Missing dist/super_secret_unencrypted_album.html");

  const indexHtml = fs.readFileSync(indexPath, "utf8");
  const expectedTrap =
    "SGFoYSwgeW91IHRob3VnaHQgaXQgd291bGQgYmUgdGhhdCBlYXN5PyBHbyBsb29rIGF0IHRoZSBQQ0FQLg==";
  if (!indexHtml.includes(expectedTrap)) {
    throw new Error("dist/index.html is missing the Base64 HTML comment trap.");
  }

  const keys = JSON.parse(fs.readFileSync(path.join(ROOT, "keys.json"), "utf8"));
  const secretsToCheck = [
    keys.hostOverrideCode,
    keys.vaultPassword,
    ...Object.values(keys.normalizedKeys)
  ].filter(Boolean);

  // Check JS, CSS, HTML, and encrypted JSON bundle for accidental key leaks.
  // (Static puzzle assets like stage6-cert.pem intentionally hold their puzzle clue.)
  const codeAndBundleFiles = allFiles.filter((f) => {
    const rel = path.relative(DIST, f).replace(/\\/g, "/");
    if (rel.startsWith("assets/") && !rel.endsWith(".js") && !rel.endsWith(".css")) {
      return false;
    }
    return /\.(js|css|html|json)$/i.test(rel);
  });

  for (const file of codeAndBundleFiles) {
    const rel = path.relative(DIST, file).replace(/\\/g, "/");
    let content = fs.readFileSync(file, "utf8");
    if (rel === "data/stages.enc.json") {
      // Only check non-ciphertext metadata in stages.enc.json; random AES-GCM base64 bytes can collide with short strings.
      const parsed = JSON.parse(content);
      const stripped = {
        ...parsed,
        stages: (parsed.stages || []).map((st) => {
          for (const slot of ["primary", "override"]) {
            const env = st[slot];
            if (!env || typeof env.ciphertext !== "string" || env.ciphertext.length < 16) {
              throw new Error(`Invalid encrypted envelope in stages.enc.json stage ${st.stage}`);
            }
          }
          return { stage: st.stage, label: st.label };
        })
      };
      content = JSON.stringify(stripped);
    }
    const lower = content.toLowerCase();
    for (const secret of secretsToCheck) {
      if (lower.includes(String(secret).toLowerCase())) {
        throw new Error(`Secret "${secret}" leaked in built file: ${rel}`);
      }
    }
  }

  console.log(
    `[verify-dist] Passed: 0 .map files, all anti-cheese files present, 0 secret leaks across ${codeAndBundleFiles.length} built files.`
  );
}

main();
