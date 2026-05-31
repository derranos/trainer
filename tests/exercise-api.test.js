const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const net = require("net");
const { spawn } = require("child_process");

const root = path.join(__dirname, "..");

function makeUser(username, password, role) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { username, salt, hash, role };
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

async function post(baseUrl, pathName, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${pathName}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { response, payload };
}

async function waitForServer(baseUrl, child) {
  const started = Date.now();
  while (Date.now() - started < 5000) {
    if (child.exitCode !== null) throw new Error(`server exited with code ${child.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) return;
    } catch (_) {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("server did not start");
}

function exercise(id, extra = {}) {
  return {
    id,
    title: "Проверка UX",
    topic: "Тест",
    stage: "1. Тест",
    difficulty: "Простая",
    level: id.endsWith("copy") ? 2 : 1,
    source: "Тест API",
    target: "|- p -> p",
    description: "Проверяет сохранение задачи.",
    allowedRules: ["ax", "impI"],
    starter: [
      { sequent: "p |- p", rule: "ax", refs: "" },
      { sequent: "|- p -> p", rule: "impI", refs: "1" }
    ],
    ...extra
  };
}

(async () => {
  const tempData = fs.mkdtempSync(path.join(os.tmpdir(), "logic-trainer-exercise-"));
  fs.mkdirSync(path.join(tempData, "exercises"));
  fs.writeFileSync(path.join(tempData, "users.json"), JSON.stringify([makeUser("admin", "pass", "admin")], null, 2));
  fs.writeFileSync(path.join(tempData, "sessions.json"), "{}\n");
  fs.writeFileSync(path.join(tempData, "exercises", "manifest.json"), JSON.stringify({ version: 1, exercises: [] }));

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), DATA_DIR: tempData },
    stdio: ["ignore", "ignore", "ignore"]
  });

  try {
    await waitForServer(baseUrl, child);
    const login = await post(baseUrl, "/api/login", { username: "admin", password: "pass" });
    assert.strictEqual(login.response.status, 200);
    const token = login.payload.token;

    const oldFormat = await post(baseUrl, "/api/exercises", exercise("ux-old"), token);
    assert.strictEqual(oldFormat.response.status, 200);
    assert.strictEqual(oldFormat.payload.exercise.id, "ux-old");

    const extended = await post(baseUrl, "/api/exercises", exercise("ux-old", {
      title: "Проверка UX обновлена",
      learningGoal: "Научиться сохранять расширенные поля.",
      tags: ["ux", "api"],
      hints: ["Начните с ax."],
      authorNotes: "Не показывать студенту."
    }), token);
    assert.strictEqual(extended.response.status, 200);

    const copied = await post(baseUrl, "/api/exercises", exercise("ux-old-copy", {
      title: "Проверка UX копия",
      learningGoal: "Проверить copy id.",
      tags: ["copy"]
    }), token);
    assert.strictEqual(copied.response.status, 200);

    const saved = JSON.parse(fs.readFileSync(path.join(tempData, "exercises", "ux-old.json"), "utf8"));
    assert.strictEqual(saved.learningGoal, "Научиться сохранять расширенные поля.");
    assert.deepStrictEqual(saved.tags, ["ux", "api"]);
    assert.deepStrictEqual(saved.hints, ["Начните с ax."]);
    assert.strictEqual(saved.authorNotes, "Не показывать студенту.");

    const manifest = JSON.parse(fs.readFileSync(path.join(tempData, "exercises", "manifest.json"), "utf8"));
    assert.strictEqual(manifest.exercises.length, 2);
    const meta = manifest.exercises.find((item) => item.id === "ux-old");
    assert.strictEqual(meta.title, "Проверка UX обновлена");
    assert.strictEqual(meta.learningGoal, "Научиться сохранять расширенные поля.");
    assert.deepStrictEqual(meta.tags, ["ux", "api"]);
    assert.strictEqual(meta.authorNotes, undefined);

    console.log("exercise api tests passed");
  } finally {
    child.kill();
    fs.rmSync(tempData, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
