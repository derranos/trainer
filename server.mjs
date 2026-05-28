import { createServer } from "node:http";
import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, "data");
const exerciseDir = path.join(dataDir, "exercises");
const manifestPath = path.join(exerciseDir, "manifest.json");
const port = Number(process.env.PORT || 8000);

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/register") {
      sendJson(res, 403, { error: "Registration is disabled. Only the configured admin can sign in." });
      return;
    }
    if (req.method === "POST" && req.url === "/api/login") {
      await handleLogin(req, res);
      return;
    }
    if (req.method === "POST" && req.url === "/api/submissions") {
      await handleSubmission(req, res);
      return;
    }
    if (req.method === "GET" && req.url === "/api/submissions") {
      await handleGetSubmissions(req, res);
      return;
    }
    if (req.method === "POST" && req.url === "/api/exercises") {
      await saveExercise(req, res);
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    serveStatic(req, res);
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Logic trainer: http://127.0.0.1:${port}/`);
});

// Helper paths
const usersPath = path.join(dataDir, "users.json");
const sessionsPath = path.join(dataDir, "sessions.json");
const submissionsCsvPath = path.join(dataDir, "submissions.csv");
const submissionsJsonlPath = path.join(dataDir, "submissions.jsonl");

async function readJsonFileSafe(p) {
  try {
    const txt = await readFile(p, "utf8");
    return JSON.parse(txt);
  } catch (e) {
    return null;
  }
}

async function writeJsonFile(p, obj) {
  await writeFile(p, `${JSON.stringify(obj, null, 2)}\n`, "utf8");
}

async function handleLogin(req, res) {
  const body = await readJsonBody(req);
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!username || !password) return sendJson(res, 400, { error: "username and password required" });
  const users = (await readJsonFileSafe(usersPath)) || [];
  const user = users.find((u) => u.username === username);
  if (!user) return sendJson(res, 401, { error: "invalid credentials" });
  if (user.role !== "admin") return sendJson(res, 403, { error: "admin access only" });
  const hash = crypto.scryptSync(password, user.salt, 64).toString("hex");
  if (hash !== user.hash) return sendJson(res, 401, { error: "invalid credentials" });
  await mkdir(dataDir, { recursive: true });
  const sessions = (await readJsonFileSafe(sessionsPath)) || {};
  const token = crypto.randomUUID();
  const expires = Date.now() + 7 * 24 * 3600 * 1000;
  sessions[token] = { username, expires };
  await writeJsonFile(sessionsPath, sessions);
  return sendJson(res, 200, { ok: true, token, username, role: user.role });
}

async function getSession(token) {
  if (!token) return null;
  const sessions = (await readJsonFileSafe(sessionsPath)) || {};
  const s = sessions[token];
  if (!s) return null;
  if (s.expires && Date.now() > s.expires) return null;
  return s;
}

async function handleSubmission(req, res) {
  const body = await readJsonBody(req);
  const auth = String(req.headers.authorization || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const session = await getSession(token);
  const username = session ? session.username : (body.username || "anonymous");
  await mkdir(dataDir, { recursive: true });

  // ensure CSV header
  try {
    await readFile(submissionsCsvPath, "utf8");
  } catch (e) {
    await writeFile(submissionsCsvPath, "timestamp,username,exerciseId,solved,lines,report\n", "utf8");
  }

  const entry = {
    timestamp: new Date().toISOString(),
    username,
    exerciseId: body.exerciseId || "",
    solved: Boolean(body.solved),
    lines: body.lines || [],
    report: body.report || null
  };

  function csvEscape(value) {
    const s = typeof value === "string" ? value : JSON.stringify(value);
    return `"${String(s).replace(/"/g, '""')}"`;
  }

  const row = [entry.timestamp, entry.username, entry.exerciseId, entry.solved ? "1" : "0", csvEscape(entry.lines), csvEscape(entry.report)].join(",");
  await appendFile(submissionsCsvPath, `${row}\n`, "utf8");
  await appendFile(submissionsJsonlPath, `${JSON.stringify(entry)}\n`, "utf8");
  return sendJson(res, 200, { ok: true });
}

async function handleGetSubmissions(req, res) {
  const auth = String(req.headers.authorization || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const session = await getSession(token);
  if (!session) return sendJson(res, 401, { error: "unauthorized" });
  const users = (await readJsonFileSafe(usersPath)) || [];
  const user = users.find((u) => u.username === session.username);
  if (!user || user.role !== "admin") return sendJson(res, 403, { error: "forbidden" });
  const lines = (await readJsonFileSafe(submissionsJsonlPath)) || null;
  // if JSONL file exists, parse it manually
  try {
    const txt = await readFile(submissionsJsonlPath, "utf8");
    const arr = txt.split(/\n/).filter(Boolean).map((l) => JSON.parse(l));
    return sendJson(res, 200, { ok: true, submissions: arr });
  } catch (e) {
    return sendJson(res, 200, { ok: true, submissions: [] });
  }
}

async function saveExercise(req, res) {
  // Only admin may save exercises
  const auth = String(req.headers.authorization || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const session = await getSession(token);
  if (!session) return sendJson(res, 401, { error: "unauthorized" });
  const users = (await readJsonFileSafe(usersPath)) || [];
  const user = users.find((u) => u.username === session.username);
  if (!user || user.role !== "admin") return sendJson(res, 403, { error: "forbidden" });

  const exercise = await readJsonBody(req);
  const normalized = normalizeExercise(exercise);
  await mkdir(exerciseDir, { recursive: true });

  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const filename = `${normalized.id}.json`;
  const filepath = path.join(exerciseDir, filename);
  await writeFile(filepath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");

  const meta = toManifestEntry(normalized, filename);
  const index = manifest.exercises.findIndex((item) => item.id === normalized.id);
  if (index >= 0) manifest.exercises[index] = meta;
  else manifest.exercises.push(meta);
  manifest.exercises.sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));

  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  sendJson(res, 200, { ok: true, exercise: normalized, manifestEntry: meta });
}

function normalizeExercise(exercise) {
  const required = ["id", "title", "topic", "stage", "difficulty", "level", "source", "target", "description"];
  for (const key of required) {
    if (exercise[key] === undefined || exercise[key] === null || String(exercise[key]).trim() === "") {
      throw new Error(`Поле ${key} обязательно.`);
    }
  }

  const id = String(exercise.id).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!id) throw new Error("id должен содержать латинские буквы, цифры, дефис или подчеркивание.");

  return {
    id,
    title: String(exercise.title).trim(),
    topic: String(exercise.topic).trim(),
    stage: String(exercise.stage).trim(),
    difficulty: String(exercise.difficulty).trim(),
    level: Number(exercise.level),
    source: String(exercise.source).trim(),
    target: String(exercise.target).trim(),
    description: String(exercise.description).trim(),
    allowedRules: Array.isArray(exercise.allowedRules) ? exercise.allowedRules : [],
    starter: Array.isArray(exercise.starter) ? exercise.starter.map((line) => ({
      sequent: String(line.sequent || "").trim(),
      rule: String(line.rule || "").trim(),
      refs: String(line.refs || "").trim()
    })) : [],
    learningGoal: String(exercise.learningGoal || "").trim(),
    tags: Array.isArray(exercise.tags)
      ? exercise.tags.map((tag) => String(tag || "").trim()).filter(Boolean)
      : [],
    hints: Array.isArray(exercise.hints)
      ? exercise.hints.map((hint) => String(hint || "").trim()).filter(Boolean)
      : [],
    authorNotes: String(exercise.authorNotes || "").trim()
  };
}

function toManifestEntry(exercise, filename) {
  const { id, title, topic, stage, difficulty, level, source, target, description, learningGoal, tags } = exercise;
  return {
    id,
    title,
    topic,
    stage,
    difficulty,
    level,
    source,
    target,
    description,
    learningGoal,
    tags,
    path: filename
  };
}

function serveStatic(req, res) {
  const rawPath = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const safePath = rawPath === "/" ? "/index.html" : rawPath;
  const fullPath = path.normalize(path.join(root, safePath));

  if (!fullPath.startsWith(root)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  const ext = path.extname(fullPath);
  res.setHeader("Content-Type", mime[ext] || "application/octet-stream");
  if (req.method === "HEAD") {
    res.end();
    return;
  }

  createReadStream(fullPath)
    .on("error", () => sendJson(res, 404, { error: "Not found" }))
    .pipe(res);
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("JSON слишком большой.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function sendJson(res, status, payload) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}
