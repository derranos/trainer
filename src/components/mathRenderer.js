const Core = window.LogicCore;

export function mathHTML(source, options = {}) {
  const mode = options.mode || "sequent";
  const normalized = Core.normalizeLogicSource(source);

  try {
    if (mode === "formula") {
      return `<span class="math">${renderFormula(Core.parseFormula(normalized))}</span>`;
    }
    return `<span class="math math-sequent">${renderSequent(Core.parseSequent(normalized))}</span>`;
  } catch (_error) {
    return `<span class="math math-fallback">${renderFallback(normalized)}</span>`;
  }
}

export function renderMathInto(node, source, options = {}) {
  node.innerHTML = mathHTML(source, options);
}

export function normalizeInputSymbols(source) {
  return Core.normalizeLogicSource(source)
    .replace(/\|-/g, "⊢")
    .replace(/->/g, "→")
    .replace(/=>/g, "→")
    .replace(/\^/g, "∧")
    .replace(/(^|\s)v(\s|$)/g, "$1∨$2")
    .replace(/~/g, "¬")
    .replace(/\bbot\b/g, "⊥")
    .replace(/\bforall\b/g, "∀")
    .replace(/\bexists\b/g, "∃");
}

function renderSequent(sequent) {
  const ctx = sequent.ctx.length
    ? sequent.ctx.map((formula) => renderFormula(formula)).join('<span class="math-punct">,</span> ')
    : '<span class="math-empty">∅</span>';
  return `${ctx} <span class="math-turnstile">⊢</span> ${renderFormula(sequent.conclusion)}`;
}

function renderFormula(formula, parentPrecedence = 0) {
  let html;
  if (formula.type === "atom") {
    html = renderAtom(formula.name);
  } else if (formula.type === "bottom") {
    html = '<span class="math-const">⊥</span>';
  } else if (formula.type === "not") {
    html = `<span class="math-op">¬</span>${renderFormula(formula.value, precedence(formula))}`;
  } else if (formula.type === "forall" || formula.type === "exists") {
    const quantifier = formula.type === "forall" ? "∀" : "∃";
    html = `<span class="math-op">${quantifier}</span><span class="math-var">${escapeHtml(formula.variable)}</span><span class="math-punct">.</span>${renderFormula(formula.body, precedence(formula))}`;
  } else {
    const op = { imp: "→", and: "∧", or: "∨" }[formula.type];
    const prec = precedence(formula);
    const left = renderFormula(formula.left, prec);
    const right = renderFormula(formula.right, formula.type === "imp" ? prec - 1 : prec);
    html = `${left} <span class="math-op">${op}</span> ${right}`;
  }

  if (precedence(formula) < parentPrecedence) {
    return `<span class="math-paren">(</span>${html}<span class="math-paren">)</span>`;
  }
  return html;
}

function renderAtom(source) {
  const parsed = parsePredicate(source);
  if (!parsed) return `<span class="math-ident">${escapeHtml(source)}</span>`;

  const args = parsed.args.map((arg) => {
    return `<span class="math-var">${escapeHtml(arg)}</span>`;
  }).join('<span class="math-punct">,</span>');

  return `<span class="math-pred">${escapeHtml(parsed.name)}</span><span class="math-paren">(</span>${args}<span class="math-paren">)</span>`;
}

function parsePredicate(source) {
  const text = String(source || "").replace(/\s+/g, "");
  const open = text.indexOf("(");
  if (open < 1 || !text.endsWith(")")) return null;
  return {
    name: text.slice(0, open),
    args: splitTopLevel(text.slice(open + 1, -1))
  };
}

function splitTopLevel(source) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (depth === 0 && ch === ",") {
      parts.push(source.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(source.slice(start));
  return parts.filter(Boolean);
}

function precedence(formula) {
  if (formula.type === "imp") return 1;
  if (formula.type === "or") return 2;
  if (formula.type === "and") return 3;
  if (formula.type === "not" || formula.type === "forall" || formula.type === "exists") return 4;
  return 5;
}

function renderFallback(source) {
  return escapeHtml(normalizeInputSymbols(source))
    .replaceAll("⊢", '<span class="math-turnstile">⊢</span>')
    .replaceAll("→", '<span class="math-op">→</span>')
    .replaceAll("¬", '<span class="math-op">¬</span>')
    .replaceAll("∧", '<span class="math-op">∧</span>')
    .replaceAll("∨", '<span class="math-op">∨</span>')
    .replaceAll("∀", '<span class="math-op">∀</span>')
    .replaceAll("∃", '<span class="math-op">∃</span>')
    .replaceAll("⊥", '<span class="math-const">⊥</span>');
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
