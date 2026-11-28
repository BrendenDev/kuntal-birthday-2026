import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

function findGit() {
  const candidates = [
    "git",
    "C:\\Program Files\\Git\\cmd\\git.exe",
    "C:\\Program Files\\Git\\bin\\git.exe"
  ];
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore" });
      return candidate;
    } catch {
      // Try next candidate.
    }
  }
  throw new Error("git executable not found.");
}

function runGit(git, args, cwd) {
  return execFileSync(git, args, { cwd, encoding: "utf8" }).trim();
}

function tryRunGit(git, args, cwd, fallback = "") {
  try {
    return runGit(git, args, cwd) || fallback;
  } catch {
    return fallback;
  }
}

function main() {
  if (!fs.existsSync(DIST)) {
    throw new Error("dist/ does not exist. Run npm run build first.");
  }

  const git = findGit();
  const remoteUrl = runGit(git, ["remote", "get-url", "origin"], ROOT);
  const gitName = tryRunGit(git, ["config", "user.name"], ROOT, "Birthday Host");
  const gitEmail = tryRunGit(git, ["config", "user.email"], ROOT, "host@localhost");

  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), "kuntal-gh-pages-"));
  try {
    fs.cpSync(DIST, stageDir, { recursive: true });
    fs.writeFileSync(path.join(stageDir, ".nojekyll"), "", "utf8");

    runGit(git, ["init", "-b", "gh-pages"], stageDir);
    runGit(git, ["config", "user.name", gitName], stageDir);
    runGit(git, ["config", "user.email", gitEmail], stageDir);
    runGit(git, ["add", "-A"], stageDir);
    runGit(git, ["commit", "-m", "Deploy static incident console"], stageDir);
    runGit(git, ["push", "--force", remoteUrl, "gh-pages"], stageDir);
    console.log(`[deploy-pages] Pushed compiled dist/ to ${remoteUrl} (branch: gh-pages).`);
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

main();
