/**
 * Push project files to GitHub via Replit Connectors proxy (Git Data API approach).
 * Usage: node scripts/push-to-github.mjs
 */
import { ReplitConnectors } from "@replit/connectors-sdk";
import fs from "fs";
import path from "path";

const connectors = new ReplitConnectors();
const OWNER = "gincso";
const REPO = "multi-agent-app-builder";

// Patterns to exclude
const EXCLUDE_DIRS = new Set([
  "node_modules", ".git", ".local", "dist", ".turbo", "build",
  "__pycache__", ".cache", ".pnpm-store", "coverage"
]);
const EXCLUDE_FILES = new Set([".DS_Store", "Thumbs.db"]);
const EXCLUDE_EXTS = new Set([".log", ".lock"]);
// Explicitly include pnpm-lock.yaml since it's important
const ALWAYS_INCLUDE = new Set(["pnpm-lock.yaml"]);

function shouldInclude(filePath) {
  const parts = filePath.split(path.sep);
  for (const part of parts) {
    if (EXCLUDE_DIRS.has(part)) return false;
  }
  const base = path.basename(filePath);
  if (EXCLUDE_FILES.has(base)) return false;
  const ext = path.extname(base);
  if (ALWAYS_INCLUDE.has(base)) return true;
  if (EXCLUDE_EXTS.has(ext)) return false;
  return true;
}

function collectFiles(dir, base = "") {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const relPath = base ? `${base}/${entry.name}` : entry.name;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!EXCLUDE_DIRS.has(entry.name)) {
        results.push(...collectFiles(fullPath, relPath));
      }
    } else if (entry.isFile()) {
      if (shouldInclude(relPath)) {
        results.push({ relPath, fullPath });
      }
    }
  }
  return results;
}

async function githubRequest(endpoint, method = "GET", body = null) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body) opts.body = JSON.stringify(body);
  const res = await connectors.proxy("github", endpoint, opts);
  const data = await res.json();
  return { status: res.status, data };
}

async function createBlob(content) {
  const { status, data } = await githubRequest(
    `/repos/${OWNER}/${REPO}/git/blobs`,
    "POST",
    { content: Buffer.from(content).toString("base64"), encoding: "base64" }
  );
  if (status !== 201) throw new Error(`Blob create failed: ${JSON.stringify(data)}`);
  return data.sha;
}

async function main() {
  const root = process.cwd();

  // Step 1: Seed the empty repo with a README via Contents API (initializes default branch)
  console.log("Initializing repository with README...");
  const readmeContent = Buffer.from(`# Multi-Agent App Builder\n\nA full-stack multi-agent app builder platform powered by AI.\n`).toString("base64");
  const { status: seedStatus, data: seedData } = await githubRequest(
    `/repos/${OWNER}/${REPO}/contents/README.md`,
    "PUT",
    {
      message: "chore: initialize repository",
      content: readmeContent,
      branch: "main",
    }
  );
  if (seedStatus !== 201 && seedStatus !== 200) throw new Error(`Seed failed: ${JSON.stringify(seedData)}`);
  const parentSha = seedData.commit.sha;
  console.log("Repo initialized, parent commit:", parentSha);

  // Step 2: Collect all project files
  console.log(`Collecting files from ${root}...`);
  const files = collectFiles(root);
  console.log(`Found ${files.length} files to push`);

  // Step 3: Create blobs for all files
  const treeEntries = [];
  let done = 0;
  for (const { relPath, fullPath } of files) {
    // Skip README.md since we just created it
    if (relPath === "README.md") continue;
    const content = fs.readFileSync(fullPath);
    const sha = await createBlob(content);
    treeEntries.push({ path: relPath, mode: "100644", type: "blob", sha });
    done++;
    if (done % 20 === 0) console.log(`  ${done}/${files.length} blobs created...`);
  }
  console.log(`All ${treeEntries.length} blobs created`);

  // Step 4: Get base tree SHA from the init commit
  const { data: initCommit } = await githubRequest(`/repos/${OWNER}/${REPO}/git/commits/${parentSha}`);
  const baseTreeSha = initCommit.tree.sha;

  // Step 5: Create tree on top of existing tree
  const { status: treeStatus, data: treeData } = await githubRequest(
    `/repos/${OWNER}/${REPO}/git/trees`,
    "POST",
    { base_tree: baseTreeSha, tree: treeEntries }
  );
  if (treeStatus !== 201) throw new Error(`Tree create failed: ${JSON.stringify(treeData)}`);
  console.log("Tree created:", treeData.sha);

  // Step 6: Create commit with parent
  const { status: commitStatus, data: commitData } = await githubRequest(
    `/repos/${OWNER}/${REPO}/git/commits`,
    "POST",
    {
      message: "feat: initial commit — Multi-Agent App Builder",
      tree: treeData.sha,
      parents: [parentSha],
      author: { name: "Replit Agent", email: "agent@replit.com", date: new Date().toISOString() },
    }
  );
  if (commitStatus !== 201) throw new Error(`Commit create failed: ${JSON.stringify(commitData)}`);
  console.log("Commit created:", commitData.sha);

  // Step 7: Force-update main branch ref
  const { status: refStatus, data: refData } = await githubRequest(
    `/repos/${OWNER}/${REPO}/git/refs/heads/main`,
    "PATCH",
    { sha: commitData.sha, force: true }
  );
  if (refStatus !== 200) throw new Error(`Ref update failed: ${JSON.stringify(refData)}`);

  console.log(`\nDone! Pushed to https://github.com/${OWNER}/${REPO}`);
}

main().catch(e => { console.error(e); process.exit(1); });
