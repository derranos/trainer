import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const exerciseDir = path.join(root, "data", "exercises");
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

async function saveExercise(req, res) {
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
    })) : []
  };
}

function toManifestEntry(exercise, filename) {
  const { id, title, topic, stage, difficulty, level, source, target, description } = exercise;
  return { id, title, topic, stage, difficulty, level, source, target, description, path: filename };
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
