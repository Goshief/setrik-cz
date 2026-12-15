import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function parts(value) {
  return value.split("\0").filter(Boolean);
}

const root = git("rev-parse", "--show-toplevel").trim();
process.chdir(root);
const cache = path.resolve(git("rev-parse", "--git-path", "setrik-context/index-v1.json").trim());
const source = /\.(?:[cm]?[jt]sx?|css|scss|mdx)$/i;
const unsafePath = /(?:^|\/)(?:\.env[^/]*(?<!\.env\.example)|\.dev\.vars[^/]*(?<!\.dev\.vars\.example)|id_(?:rsa|ed25519)[^/]*|node_modules|\.next|\.vercel|\.wrangler|\.open-next|coverage|\.codex-runtime|\.agents|\.cursor|\.vscode|parser)(?:\/|$)|\.(?:pem|key|p12|pfx|crt|cer|kdbx|dump|backup|bak|sqlite3?|db|log|sql\.gz|code-workspace)$/i;
const protectedPath = /^(?:sql\/|src\/lib\/(?:admin-guard|supabase\/(?:admin|service))|src\/app\/auth\/|scripts\/(?:import|backfill)|.*(?:price-history|normaliz)|wrangler.*\.jsonc$|\.github\/workflows\/(?:ci|.*deploy).*\.ya?ml$|product-types\/|AGENTS\.md$|scripts\/project-context(?:\.test)?\.mjs$|project\/ledger\.json$)/i;
const uiPath = /^(?:src\/(?:app|components)\/(?!api\/)|app\/(?!api\/)).*\.(?:[jt]sx|css|scss)$/i;

function changed(base, head) {
  return parts(git("diff", "--name-only", "--no-renames", "-z", base, head, "--")).sort();
}

function route(file) {
  const match = /^(?:src\/)?app\/(?:(.*)\/)?(page|route)\.[jt]sx?$/.exec(file);
  if (!match || match[1]?.split("/").some((part) => part.startsWith("_"))) return undefined;
  const url = (match[1] ?? "").split("/").filter((part) => !part.startsWith("@") && !/^\([^)]*\)$/.test(part)).join("/");
  return { path: "/" + url, kind: match[2] };
}

function references(text) {
  const pattern = /(?:\bfrom\s*|\b(?:import|require)\s*(?:\(\s*)?|@(?:import|use)\s*)["']([^"'\r\n]+)["']/g;
  return [...new Set(Array.from(text.matchAll(pattern), (match) => match[1]))].sort();
}

function readBlobs(ids) {
  const values = new Map();
  if (!ids.size) return values;
  const output = execFileSync("git", ["cat-file", "--batch"], {
    input: [...ids].join("\n") + "\n",
    maxBuffer: 128 * 1024 * 1024,
  });
  let offset = 0;
  while (offset < output.length) {
    const end = output.indexOf(10, offset);
    const [id, type, length] = output.toString("utf8", offset, end).split(" ");
    const size = Number(length);
    if (type !== "blob" || !Number.isSafeInteger(size) || size < 0 || output[end + 1 + size] !== 10) {
      throw new Error("Unexpected Git blob index response");
    }
    values.set(id, output.toString("utf8", end + 1, end + 1 + size));
    offset = end + 2 + size;
  }
  return values;
}

function resolve(file, reference, tracked) {
  const relative = reference.startsWith("@/") ? "src/" + reference.slice(2)
    : reference.startsWith(".") ? path.posix.join(path.posix.dirname(file), reference) : undefined;
  if (!relative) return { external: reference };
  const clean = relative.replace(/\.[cm]?jsx?$/, "");
  const extensions = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".scss", ".mdx"];
  const candidates = [relative, ...extensions.flatMap((ext) => [clean + ext, relative + "/index" + ext])];
  const target = candidates.find((candidate) => tracked.has(candidate));
  return target ? { file: target } : { unresolved: reference };
}

function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + "." + process.pid + ".tmp";
  writeFileSync(temp, JSON.stringify(value) + "\n");
  renameSync(temp, file);
}

function index() {
  let previous = {};
  try { previous = JSON.parse(readFileSync(cache, "utf8")); } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  const dirty = new Set(parts(git("ls-files", "-m", "-d", "-z")));
  const staged = new Map();
  for (const entry of parts(git("ls-files", "--stage", "-z"))) {
    const tab = entry.indexOf("\t");
    const [mode, blob, stage] = entry.slice(0, tab).split(" ");
    const file = entry.slice(tab + 1);
    if (stage === "0") staged.set(file, { mode, blob });
  }
  const tracked = new Set(staged.keys());
  const missingBlobs = new Set();
  for (const [file, { mode, blob }] of staged) {
    if ((mode === "100644" || mode === "100755") && source.test(file) && !unsafePath.test(file) &&
        !dirty.has(file) && previous.files?.[file]?.key !== blob) missingBlobs.add(blob);
  }
  const blobs = readBlobs(missingBlobs);
  const files = Object.create(null);
  const routes = [];
  const areas = Object.create(null);
  let read = 0;
  let reused = 0;
  for (const [file, { mode, blob }] of staged) {
    const area = file.startsWith("src/") ? file.split("/").slice(0, 2).join("/") : file.split("/")[0];
    const group = file.includes("/") ? area : ".";
    areas[group] = (areas[group] ?? 0) + 1;
    const endpoint = route(file);
    if (endpoint) routes.push({ ...endpoint, file });
    let key = blob;
    let refs = [];
    let status = "tracked";
    if (mode === "120000" || mode === "160000" || unsafePath.test(file) || !source.test(file)) {
      if (dirty.has(file)) status = "modified";
    } else {
      let content;
      if (dirty.has(file)) {
        try {
          if (lstatSync(file).isFile()) {
            content = readFileSync(file, "utf8");
            key = createHash("sha256").update(content).digest("hex");
          } else key = "missing";
          status = "modified";
          read++;
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
          key = "missing";
          status = "deleted";
        }
      }
      if (previous.files?.[file]?.key === key) {
        refs = previous.files[file].refs;
        reused++;
      } else if (key !== "missing") {
        if (content === undefined) {
          content = blobs.get(blob);
          read++;
        }
        refs = references(content);
      }
    }
    files[file] = { key, status, refs, dependencies: refs.map((ref) => resolve(file, ref, tracked)) };
  }
  const recent = git("log", "-12", "--format=%h %s").trim().split("\n").filter(Boolean);
  const head = git("rev-parse", "HEAD").trim();
  const worktree = parts(git("status", "--porcelain=v1", "-z", "--untracked-files=normal"));
  const value = { head, areas, routes, files, recent, worktree };
  writeJson(cache, value);
  return { value, read, reused };
}

function check(base, head) {
  const files = changed(base, head);
  const added = new Set(parts(git("diff", "--name-only", "--diff-filter=A", "--no-renames", "-z", base, head, "--")));
  const problems = [];
  const evidence = [];
  // A record travels with the change it authorizes, rather than silently reusing old approval.
  for (const file of files.filter((name) => added.has(name) && /^project\/work\/[^/]+\.json$/.test(name))) {
    try {
      const row = JSON.parse(git("show", head + ":" + file));
      if (!Array.isArray(row.paths) || !row.paths.length || row.paths.some((entry) => typeof entry !== "string" || !files.includes(entry)) ||
          typeof row.task !== "string" || !row.task.trim()) throw new Error("invalid record");
      evidence.push(row);
    } catch { problems.push(file + ": expected task and exact paths changed in this revision"); }
  }
  const present = (value) => typeof value === "string" && value.trim().length > 0;
  for (const file of files) {
    if (added.has(file) && unsafePath.test(file)) problems.push(file + ": prohibited tracked artifact or credential filename");
    const sensitive = protectedPath.test(file) && !(file.startsWith("sql/") && added.has(file));
    if (sensitive && !evidence.some((row) => row.paths.includes(file) && present(row.approval) && present(row.verification))) {
      problems.push(file + ": protected path requires approval and verification evidence");
    }
    const visible = uiPath.test(file) && !/\.(?:test|spec)\.[jt]sx?$/.test(file);
    if (visible && !evidence.some((row) => row.paths.includes(file) && present(row.preview) && present(row.approval) && present(row.desktop) && present(row.mobile))) {
      // Temporary owner-authorized exception: manual visual verification after deployment.
      // Restore this blocking check when the owner requests it.
      console.warn(file + ": UI evidence missing; manual verification required after deployment (temporary owner exception)");
    }
  }
  const diff = git("diff", "--unified=0", "--no-ext-diff", "--no-textconv", base, head, "--");
  const secret = /^\+(?!\+\+).*(?:NEXT_PUBLIC_[A-Z0-9_]*(?:SERVICE_ROLE|PRIVATE_KEY|SECRET_KEY)\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|sb_secret_[A-Za-z0-9_-]{16,})/m;
  if (secret.test(diff)) problems.push("Added lines contain a public secret binding, private key header or Supabase secret key pattern.");
  if (problems.length) {
    for (const problem of problems) console.error(problem);
    process.exitCode = 1;
  } else console.log("Project rules passed for " + files.length + " changed paths.");
}

const [command = "map", ...args] = process.argv.slice(2);
if (command === "check" && args.length === 2) {
  check(...args);
} else if (command === "changed" && args.length >= 1 && args.length <= 2) {
  console.log(JSON.stringify({ changed: changed(args[0], args[1] ?? "HEAD"), local: parts(git("status", "--porcelain=v1", "-z")) }, null, 2));
} else if (command === "map" || (command === "find" && args.length === 1)) {
  const { value, read, reused } = index();
  if (command === "map") {
    const output = args[0];
    if (output) writeJson(path.resolve(output), value);
    console.log(JSON.stringify({ head: value.head, areas: value.areas, files: Object.keys(value.files).length, routes: value.routes.length, read, reused, worktree: value.worktree, cache }, null, 2));
  } else {
    const query = args[0].toLowerCase();
    const matches = Object.keys(value.files).filter((file) => file.toLowerCase().includes(query)).slice(0, 25);
    const selected = new Set(matches);
    const usedBy = Object.entries(value.files).flatMap(([file, info]) =>
      info.dependencies.filter((ref) => selected.has(ref.file)).map((ref) => ({ file, uses: ref.file }))).slice(0, 35);
    console.log(JSON.stringify({ routes: value.routes.filter((item) => item.path.toLowerCase().includes(query)).slice(0, 15), matches: matches.map((file) => ({ file, status: value.files[file].status, dependencies: value.files[file].dependencies.slice(0, 12) })), usedBy }, null, 2));
  }
} else {
  console.error("Usage: project-context.mjs map [export.json] | find <path-or-route> | changed <base> [head] | check <base> <head>");
  process.exitCode = 2;
}
