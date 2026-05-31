const assert = require("assert");
const fs = require("fs");
const path = require("path");
const core = require("../src/core.js");

const exerciseDir = path.join(__dirname, "..", "data", "exercises");
const manifest = JSON.parse(fs.readFileSync(path.join(exerciseDir, "manifest.json"), "utf8"));

function okProof(lines, target) {
  const report = core.validateProof(lines, target);
  assert.strictEqual(report.solved, true, report.results.map((r) => r.message).join("\n"));
}

function badProof(lines, target) {
  const report = core.validateProof(lines, target);
  assert.strictEqual(report.solved, false);
  assert.ok(report.results.some((result) => !result.ok));
}

assert.strictEqual(
  core.formatSequent(core.parseSequent("p, q |- p -> q")),
  "p, q ⊢ p → q"
);

assert.strictEqual(
  core.formatSequent(core.parseSequent("forall x.R(x,x) |- exists y.R(a,y)")),
  "∀x.R(x,x) ⊢ ∃y.R(a,y)"
);

assert.strictEqual(
  core.formatSequent(core.parseSequent("\\forall x.R(x,x) \\vdash \\exists y.R(a,y)")),
  "∀x.R(x,x) ⊢ ∃y.R(a,y)"
);

// Alpha-equivalence: bound variable names shouldn't matter
assert.strictEqual(
  core.sameFormula(core.parseFormula("forall x.P(x)"), core.parseFormula("forall y.P(y)")),
  true
);

// existsE simple sanity check: branch with instance A[a/x]
okProof(
  [
    { sequent: "exists x.P(x) |- exists x.P(x)", rule: "ax", refs: "" },
    { sequent: "exists x.P(x), P(a) |- exists x.P(x)", rule: "ax", refs: "" },
    { sequent: "exists x.P(x) |- exists x.P(x)", rule: "existsE", refs: "1, 2" }
  ],
  "exists x.P(x) |- exists x.P(x)"
);

okProof(
  [
    { sequent: "p |- p", rule: "ax", refs: "" },
    { sequent: "|- p -> p", rule: "impI", refs: "1" }
  ],
  "|- p -> p"
);

okProof(
  [
    { sequent: "p -> q, p |- p -> q", rule: "ax", refs: "" },
    { sequent: "p -> q, p |- p", rule: "ax", refs: "" },
    { sequent: "p -> q, p |- q", rule: "impE", refs: "1, 2" },
    { sequent: "p -> q |- p -> q", rule: "impI", refs: "3" }
  ],
  "p -> q |- p -> q"
);

okProof(
  [
    { sequent: "~p ^ ~q, p v q |- p v q", rule: "ax", refs: "" },
    { sequent: "~p ^ ~q, p v q, p |- ~p ^ ~q", rule: "ax", refs: "" },
    { sequent: "~p ^ ~q, p v q, p |- ~p", rule: "andE1", refs: "2" },
    { sequent: "~p ^ ~q, p v q, p |- p", rule: "ax", refs: "" },
    { sequent: "~p ^ ~q, p v q, p |- bot", rule: "notE", refs: "3, 4" },
    { sequent: "~p ^ ~q, p v q, q |- ~p ^ ~q", rule: "ax", refs: "" },
    { sequent: "~p ^ ~q, p v q, q |- ~q", rule: "andE2", refs: "6" },
    { sequent: "~p ^ ~q, p v q, q |- q", rule: "ax", refs: "" },
    { sequent: "~p ^ ~q, p v q, q |- bot", rule: "notE", refs: "7, 8" },
    { sequent: "~p ^ ~q, p v q |- bot", rule: "orE", refs: "1, 5, 9" },
    { sequent: "~p ^ ~q |- ~(p v q)", rule: "notI", refs: "10" }
  ],
  "~p ^ ~q |- ~(p v q)"
);

badProof(
  [
    { sequent: "p |- q", rule: "ax", refs: "" }
  ],
  "p |- q"
);

okProof(
  [
    { sequent: "forall x.R(x,x) |- forall x.R(x,x)", rule: "ax", refs: "" },
    { sequent: "forall x.R(x,x) |- R(a,a)", rule: "forallE", refs: "1" },
    { sequent: "forall x.R(x,x) |- exists y.R(a,y)", rule: "existsI", refs: "2" },
    { sequent: "forall x.R(x,x) |- forall x.exists y.R(x,y)", rule: "forallI", refs: "3" }
  ],
  "forall x.R(x,x) |- forall x.exists y.R(x,y)"
);

for (const item of manifest.exercises) {
  const exercise = JSON.parse(fs.readFileSync(path.join(exerciseDir, item.path), "utf8"));
  if (!exercise.starter || exercise.starter.length === 0) continue;
  const report = core.validateProof(exercise.starter, exercise.target);
  assert.strictEqual(
    report.solved,
    true,
    `${exercise.id}\n${report.results.map((result, index) => `${index + 1}. ${result.message}`).join("\n")}`
  );
}

console.log("core tests passed");
