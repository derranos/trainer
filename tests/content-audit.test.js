const assert = require("assert");
const fs = require("fs");
const path = require("path");
const core = require("../src/core.js");

const exerciseDir = path.join(__dirname, "..", "data", "exercises");
const manifest = JSON.parse(fs.readFileSync(path.join(exerciseDir, "manifest.json"), "utf8"));
const requiredMeta = ["id", "title", "topic", "stage", "difficulty", "level", "source", "target", "description", "path"];
const requiredExercise = ["id", "title", "topic", "stage", "difficulty", "level", "source", "target", "description", "allowedRules", "starter"];

assert.strictEqual(manifest.version, 1);
assert.ok(Array.isArray(manifest.exercises));
assert.ok(manifest.exercises.length > 0);

const ids = new Set();
const levels = new Set();

for (const meta of manifest.exercises) {
  for (const key of requiredMeta) {
    assert.ok(meta[key] !== undefined && meta[key] !== "", `${meta.id || "unknown"} missing manifest field ${key}`);
  }
  if (meta.tags !== undefined) assert.ok(Array.isArray(meta.tags), `${meta.id} manifest tags should be an array`);
  if (meta.learningGoal !== undefined) assert.strictEqual(typeof meta.learningGoal, "string", `${meta.id} manifest learningGoal should be a string`);
  assert.strictEqual(meta.authorNotes, undefined, `${meta.id} manifest should not expose authorNotes`);
  assert.match(meta.id, /^[a-z0-9_-]+$/);
  assert.ok(!ids.has(meta.id), `duplicate exercise id ${meta.id}`);
  assert.ok(!levels.has(meta.level), `duplicate exercise level ${meta.level}`);
  ids.add(meta.id);
  levels.add(meta.level);

  const filePath = path.join(exerciseDir, meta.path);
  assert.ok(fs.existsSync(filePath), `${meta.id} file is missing`);
  const exercise = JSON.parse(fs.readFileSync(filePath, "utf8"));

  for (const key of requiredExercise) {
    assert.ok(exercise[key] !== undefined && exercise[key] !== "", `${meta.id} missing exercise field ${key}`);
  }
  if (exercise.learningGoal !== undefined) assert.strictEqual(typeof exercise.learningGoal, "string", `${meta.id} learningGoal should be a string`);
  if (exercise.tags !== undefined) assert.ok(Array.isArray(exercise.tags), `${meta.id} tags should be an array`);
  if (exercise.hints !== undefined) assert.ok(Array.isArray(exercise.hints), `${meta.id} hints should be an array`);
  if (exercise.authorNotes !== undefined) assert.strictEqual(typeof exercise.authorNotes, "string", `${meta.id} authorNotes should be a string`);
  for (const key of ["id", "title", "topic", "stage", "difficulty", "level", "source", "target", "description"]) {
    assert.deepStrictEqual(exercise[key], meta[key], `${meta.id} manifest mismatch for ${key}`);
  }

  assert.doesNotThrow(() => core.parseSequent(exercise.target), `${meta.id} target should parse`);
  assert.ok(Array.isArray(exercise.allowedRules), `${meta.id} allowedRules should be an array`);
  assert.ok(exercise.allowedRules.length > 0, `${meta.id} should allow at least one rule`);
  exercise.allowedRules.forEach((ruleId) => assert.ok(core.RULES[ruleId], `${meta.id} unknown rule ${ruleId}`));

  assert.ok(Array.isArray(exercise.starter), `${meta.id} starter should be an array`);
  for (const [index, line] of exercise.starter.entries()) {
    assert.ok(exercise.allowedRules.includes(line.rule), `${meta.id} line ${index + 1} uses a disallowed rule`);
  }

  if (exercise.starter.length > 0) {
    const report = core.validateProof(exercise.starter, exercise.target);
    assert.strictEqual(
      report.solved,
      true,
      `${exercise.id}\n${report.results.map((result, index) => `${index + 1}. ${result.message}`).join("\n")}`
    );
  }
}

console.log("content audit passed");
