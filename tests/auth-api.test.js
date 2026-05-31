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

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

async function request(baseUrl, pathName, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${pathName}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body || {})
  });
  const payload = await response.json().catch(() => ({}));
  return { response, payload };
}

async function waitForServer(baseUrl, child) {
  const started = Date.now();
  let lastError = null;
  while (Date.now() - started < 5000) {
    if (child.exitCode !== null) {
      throw new Error(`server exited with code ${child.exitCode}`);
    }
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw lastError || new Error("server did not start");
}

(async () => {
  const tempData = fs.mkdtempSync(path.join(os.tmpdir(), "logic-trainer-auth-"));
  fs.mkdirSync(path.join(tempData, "exercises"));
  fs.writeFileSync(
    path.join(tempData, "users.json"),
    JSON.stringify([
      makeUser("admin", "admin-pass", "admin"),
      makeUser("student", "student-pass", "user")
    ], null, 2)
  );
  fs.writeFileSync(path.join(tempData, "sessions.json"), "{}\n");
  fs.writeFileSync(path.join(tempData, "exercises", "manifest.json"), JSON.stringify({ version: 1, exercises: [] }));

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), DATA_DIR: tempData },
    stdio: ["ignore", "ignore", "pipe"]
  });

  try {
    await waitForServer(baseUrl, child);

    const register = await request(baseUrl, "/api/register", { username: "new", password: "pass" });
    assert.strictEqual(register.response.status, 403);

    const student = await request(baseUrl, "/api/login", { username: "student", password: "student-pass" });
    assert.strictEqual(student.response.status, 403);

    const admin = await request(baseUrl, "/api/login", { username: "admin", password: "admin-pass" });
    assert.strictEqual(admin.response.status, 200);
    assert.strictEqual(admin.payload.role, "admin");
    assert.ok(admin.payload.token);

    const saveWithoutToken = await request(baseUrl, "/api/exercises", { id: "x" });
    assert.strictEqual(saveWithoutToken.response.status, 401);

    console.log("auth api tests passed");
  } finally {
    child.kill();
    fs.rmSync(tempData, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
