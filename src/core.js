(function (global) {
  "use strict";

  const RULES = {
    ax: {
      label: "ax",
      arity: 0,
      description: "A входит в список гипотез Γ, значит Γ ⊢ A."
    },
    impI: {
      label: "I→",
      arity: 1,
      description: "Из Γ, A ⊢ B получить Γ ⊢ A → B."
    },
    impE: {
      label: "E→",
      arity: 2,
      description: "Из Γ ⊢ A → B и Γ ⊢ A получить Γ ⊢ B."
    },
    andI: {
      label: "I∧",
      arity: 2,
      description: "Из Γ ⊢ A и Γ ⊢ B получить Γ ⊢ A ∧ B."
    },
    andE1: {
      label: "E∧¹",
      arity: 1,
      description: "Из Γ ⊢ A ∧ B получить Γ ⊢ A."
    },
    andE2: {
      label: "E∧²",
      arity: 1,
      description: "Из Γ ⊢ A ∧ B получить Γ ⊢ B."
    },
    orI1: {
      label: "I∨¹",
      arity: 1,
      description: "Из Γ ⊢ A получить Γ ⊢ A ∨ B."
    },
    orI2: {
      label: "I∨²",
      arity: 1,
      description: "Из Γ ⊢ B получить Γ ⊢ A ∨ B."
    },
    orE: {
      label: "E∨",
      arity: 3,
      description: "Из Γ ⊢ A∨B, Γ,A ⊢ C и Γ,B ⊢ C получить Γ ⊢ C."
    },
    notI: {
      label: "I¬",
      arity: 1,
      description: "Из Γ, A ⊢ ⊥ получить Γ ⊢ ¬A."
    },
    notE: {
      label: "E¬",
      arity: 2,
      description: "Из Γ ⊢ A и Γ ⊢ ¬A получить Γ ⊢ ⊥."
    },
    botE: {
      label: "E⊥",
      arity: 1,
      description: "Из Γ ⊢ ⊥ получить Γ ⊢ A."
    },
    notNotE: {
      label: "¬¬",
      arity: 1,
      description: "Классическое снятие двойного отрицания: Γ ⊢ ¬¬A дает Γ ⊢ A."
    },
    tnd: {
      label: "TND",
      arity: 0,
      description: "Закон исключенного третьего: Γ ⊢ A ∨ ¬A."
    },
    weak: {
      label: "weak",
      arity: 1,
      description: "Утончение: из Γ ⊢ A получить Γ, Δ ⊢ A."
    },
    cut: {
      label: "cut",
      arity: 2,
      description: "Из Γ ⊢ A и Γ, A ⊢ B получить Γ ⊢ B."
    },
    forallE: {
      label: "E∀",
      arity: 1,
      description: "Из Γ ⊢ ∀x.A получить Γ ⊢ A[t/x]."
    },
    forallI: {
      label: "I∀",
      arity: 1,
      description: "Из Γ ⊢ A[a/x] получить Γ ⊢ ∀x.A, если a свежая для Γ."
    },
    existsI: {
      label: "I∃",
      arity: 1,
      description: "Из Γ ⊢ A[t/x] получить Γ ⊢ ∃x.A."
    }
    ,
    existsE: {
      label: "E∃",
      arity: 2,
      description: "Из Γ ⊢ ∃x.A и Γ, A[a/x] ⊢ C получить Γ ⊢ C (a свежий)."
    }
  };

  function atom(name) {
    return { type: "atom", name };
  }

  function bottom() {
    return { type: "bottom" };
  }

  function unary(type, value) {
    return { type, value };
  }

  function quantified(type, variable, body) {
    return { type, variable, body };
  }

  function binary(type, left, right) {
    return { type, left, right };
  }

  class LogicError extends Error {
    constructor(message) {
      super(message);
      this.name = "LogicError";
    }
  }

  function tokenize(source) {
    const text = normalizeLogicSource(source).trim();
    const tokens = [];
    let i = 0;

    while (i < text.length) {
      const ch = text[i];

      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }

      const two = text.slice(i, i + 2);
      if (two === "|-") {
        tokens.push({ type: "turnstile", value: "|-" });
        i += 2;
        continue;
      }
      if (two === "->" || two === "=>") {
        tokens.push({ type: "op", value: "imp" });
        i += 2;
        continue;
      }
      if (two === "/\\" || two === "&&") {
        tokens.push({ type: "op", value: "and" });
        i += 2;
        continue;
      }
      if (two === "\\/" || two === "||") {
        tokens.push({ type: "op", value: "or" });
        i += 2;
        continue;
      }

      if (ch === "⊢") {
        tokens.push({ type: "turnstile", value: "|-" });
        i += 1;
        continue;
      }
      if (ch === "→" || ch === "⇒") {
        tokens.push({ type: "op", value: "imp" });
        i += 1;
        continue;
      }
      if (ch === "∧" || ch === "^" || ch === "&") {
        tokens.push({ type: "op", value: "and" });
        i += 1;
        continue;
      }
      if (ch === "∨" || ch === "|") {
        tokens.push({ type: "op", value: "or" });
        i += 1;
        continue;
      }
      if (ch === "¬" || ch === "~" || ch === "!") {
        tokens.push({ type: "op", value: "not" });
        i += 1;
        continue;
      }
      if (ch === "(") {
        tokens.push({ type: "lparen", value: ch });
        i += 1;
        continue;
      }
      if (ch === ")") {
        tokens.push({ type: "rparen", value: ch });
        i += 1;
        continue;
      }
      if (ch === "⊥") {
        tokens.push({ type: "bottom", value: "⊥" });
        i += 1;
        continue;
      }
      if (ch === "∀" || ch === "∃") {
        tokens.push({ type: "quantifier", value: ch === "∀" ? "forall" : "exists" });
        i += 1;
        continue;
      }
      if (ch === ".") {
        tokens.push({ type: "dot", value: "." });
        i += 1;
        continue;
      }

      if (/[A-Za-zА-Яа-я_∀∃]/.test(ch)) {
        const start = i;
        i += 1;
        while (i < text.length && /[A-Za-zА-Яа-я0-9_']/.test(text[i])) {
          i += 1;
        }

        let word = text.slice(start, i);
        const lower = word.toLowerCase();

        if (lower === "forall" || lower === "all") {
          tokens.push({ type: "quantifier", value: "forall" });
          continue;
        }
        if (lower === "exists" || lower === "ex") {
          tokens.push({ type: "quantifier", value: "exists" });
          continue;
        }
        if (lower === "not") {
          tokens.push({ type: "op", value: "not" });
          continue;
        }
        if (lower === "bot" || lower === "false") {
          tokens.push({ type: "bottom", value: "⊥" });
          continue;
        }
        if (lower === "v" && isOperatorV(text, start, i)) {
          tokens.push({ type: "op", value: "or" });
          continue;
        }

        if (text[i] === "(") {
          const end = scanBalanced(text, i);
          word += text.slice(i, end + 1);
          i = end + 1;
        }

        tokens.push({ type: "atom", value: word });
        continue;
      }

      throw new LogicError(`Не удалось прочитать символ "${ch}".`);
    }

    return tokens;
  }

  function isOperatorV(text, start, end) {
    const before = start === 0 ? " " : text[start - 1];
    const after = end >= text.length ? " " : text[end];
    return /\s|\(|\)/.test(before) && /\s|\(|\)/.test(after);
  }

  function scanBalanced(text, openIndex) {
    let depth = 0;
    for (let i = openIndex; i < text.length; i += 1) {
      if (text[i] === "(") depth += 1;
      if (text[i] === ")") depth -= 1;
      if (depth === 0) return i;
    }
    throw new LogicError("В атомарной формуле не закрыта скобка.");
  }

  class Parser {
    constructor(tokens) {
      this.tokens = tokens;
      this.pos = 0;
    }

    peek() {
      return this.tokens[this.pos] || null;
    }

    consume(type, value) {
      const token = this.peek();
      if (!token || token.type !== type || (value && token.value !== value)) {
        return null;
      }
      this.pos += 1;
      return token;
    }

    expect(type, value) {
      const token = this.consume(type, value);
      if (!token) {
        const found = this.peek() ? this.peek().value : "конец строки";
        throw new LogicError(`Ожидалось ${value || type}, найдено: ${found}.`);
      }
      return token;
    }

    parseFormula() {
      const formula = this.parseImplication();
      if (this.peek()) {
        throw new LogicError(`Лишний фрагмент формулы: "${this.peek().value}".`);
      }
      return formula;
    }

    parseImplication() {
      let left = this.parseOr();
      if (this.consume("op", "imp")) {
        const right = this.parseImplication();
        left = binary("imp", left, right);
      }
      return left;
    }

    parseOr() {
      let left = this.parseAnd();
      while (this.consume("op", "or")) {
        left = binary("or", left, this.parseAnd());
      }
      return left;
    }

    parseAnd() {
      let left = this.parseUnary();
      while (this.consume("op", "and")) {
        left = binary("and", left, this.parseUnary());
      }
      return left;
    }

    parseUnary() {
      const quantifier = this.consume("quantifier");
      if (quantifier) {
        const variable = this.expect("atom").value;
        if (variable.includes("(")) {
          throw new LogicError("После квантора должна идти переменная, а не предикат.");
        }
        this.consume("dot");
        return quantified(quantifier.value, variable, this.parseUnary());
      }
      if (this.consume("op", "not")) {
        return unary("not", this.parseUnary());
      }
      if (this.consume("lparen")) {
        const inside = this.parseImplication();
        this.expect("rparen");
        return inside;
      }
      const atomToken = this.consume("atom");
      if (atomToken) {
        return atom(atomToken.value);
      }
      if (this.consume("bottom")) {
        return bottom();
      }

      const found = this.peek() ? this.peek().value : "конец строки";
      throw new LogicError(`Ожидалась формула, найдено: ${found}.`);
    }
  }

  function parseFormula(source) {
    const tokens = tokenize(source);
    if (tokens.length === 0) {
      throw new LogicError("Пустая формула.");
    }
    return new Parser(tokens).parseFormula();
  }

  function parseContext(source) {
    const text = String(source || "").replace(/`/g, "").trim();
    if (!text) return [];
    return splitTopLevel(text).map(parseFormula);
  }

  function splitTopLevel(source) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (ch === "(") depth += 1;
      if (ch === ")") depth -= 1;
      if (depth === 0 && (ch === "," || ch === ";")) {
        const part = source.slice(start, i).trim();
        if (part) parts.push(part);
        start = i + 1;
      }
    }
    const tail = source.slice(start).trim();
    if (tail) parts.push(tail);
    return parts;
  }

  function parseSequent(source) {
    const cleaned = normalizeLogicSource(source).replace(/⊦/g, "⊢").replace(/⊢/g, "|-").trim();
    const matches = cleaned.match(/\|-/g) || [];
    if (matches.length !== 1) {
      throw new LogicError("Секвенция должна содержать ровно один знак |- или ⊢.");
    }

    const index = cleaned.indexOf("|-");
    const leftText = cleaned.slice(0, index);
    const rightText = cleaned.slice(index + 2);
    const ctx = parseContext(leftText);
    const conclusion = parseFormula(rightText);

    return {
      ctx,
      conclusion,
      source: formatSequent({ ctx, conclusion })
    };
  }

  function tokensToSource(tokens) {
    return tokens.map((token) => token.value).join(" ");
  }

  function canonical(formula) {
    // Produce an alpha-normalized canonical representation of a formula.
    const varMap = new Map();
    let counter = 0;

    function fresh() { return `v${counter++}`; }

    function withBinding(name, fn) {
      const old = varMap.has(name) ? varMap.get(name) : undefined;
      const v = fresh();
      varMap.set(name, v);
      const res = fn();
      if (old === undefined) varMap.delete(name);
      else varMap.set(name, old);
      return res;
    }

    function termCanonicalFromText(text) {
      const pred = parsePredicate(text);
      if (!pred) return escapeText(text);
      return `${pred.name}(${pred.args.map((a) => termCanonical(parseTerm(a))).join(',')})`;
    }

    function termCanonical(term) {
      if (!term) return "";
      if (!term.args) {
        if (varMap.has(term.name)) return `var:${varMap.get(term.name)}`;
        return `sym:${term.name}`;
      }
      return `app:${term.name}(${term.args.map((a) => termCanonical(a)).join(',')})`;
    }

    function escapeText(s) {
      return String(s).replace(/[,()]/g, (m) => `_${m.charCodeAt(0)}_`);
    }

    function canon(f) {
      if (!f) return "";
      if (f.type === "atom") return `atom:${termCanonicalFromText(f.name)}`;
      if (f.type === "bottom") return "bottom";
      if (f.type === "not") return `not(${canon(f.value)})`;
      if (f.type === "forall" || f.type === "exists") {
        return withBinding(f.variable, () => `${f.type}:${varMap.get(f.variable)}(${canon(f.body)})`);
      }
      return `${f.type}(${canon(f.left)},${canon(f.right)})`;
    }

    return canon(formula);
  }

  function sameFormula(a, b) {
    return canonical(a) === canonical(b);
  }

  function uniqueCanonicals(ctx) {
    return Array.from(new Set(ctx.map(canonical))).sort();
  }

  function sameContext(a, b) {
    const ca = uniqueCanonicals(a);
    const cb = uniqueCanonicals(b);
    return ca.length === cb.length && ca.every((item, index) => item === cb[index]);
  }

  function contextHas(ctx, formula) {
    return ctx.some((item) => sameFormula(item, formula));
  }

  function contextMinus(ctx, formula) {
    return ctx.filter((item) => !sameFormula(item, formula));
  }

  function contextIsSubset(subset, superset) {
    return uniqueCanonicals(subset).every((item) => uniqueCanonicals(superset).includes(item));
  }

  function sameSequent(a, b) {
    return sameContext(a.ctx, b.ctx) && sameFormula(a.conclusion, b.conclusion);
  }

  function precedence(formula) {
    if (formula.type === "imp") return 1;
    if (formula.type === "or") return 2;
    if (formula.type === "and") return 3;
    if (formula.type === "not") return 4;
    if (formula.type === "forall" || formula.type === "exists") return 4;
    return 5;
  }

  function formatFormula(formula, parentPrecedence = 0) {
    let text;
    if (formula.type === "atom") {
      text = formula.name;
    } else if (formula.type === "bottom") {
      text = "⊥";
    } else if (formula.type === "not") {
      const inner = formatFormula(formula.value, precedence(formula));
      text = `¬${inner}`;
    } else if (formula.type === "forall" || formula.type === "exists") {
      const quantifier = formula.type === "forall" ? "∀" : "∃";
      const inner = formatFormula(formula.body, precedence(formula));
      text = `${quantifier}${formula.variable}.${inner}`;
    } else {
      const op = {
        imp: "→",
        and: "∧",
        or: "∨"
      }[formula.type];
      const prec = precedence(formula);
      const left = formatFormula(formula.left, prec);
      const right = formatFormula(formula.right, formula.type === "imp" ? prec - 1 : prec);
      text = `${left} ${op} ${right}`;
    }

    if (precedence(formula) < parentPrecedence) {
      return `(${text})`;
    }
    return text;
  }

  function formatContext(ctx) {
    return ctx.map((item) => formatFormula(item)).join(", ");
  }

  function formatSequent(sequent) {
    const left = formatContext(sequent.ctx);
    return `${left ? `${left} ` : ""}⊢ ${formatFormula(sequent.conclusion)}`;
  }

  function parseRefs(refText) {
    const text = String(refText || "").trim();
    if (!text) return [];
    return text.split(/[,\s]+/).filter(Boolean).map((part) => {
      const n = Number(part);
      if (!Number.isInteger(n) || n < 1) {
        throw new LogicError(`Ссылка "${part}" не является номером строки.`);
      }
      return n;
    });
  }

  function expectArity(ruleId, refs) {
    const rule = RULES[ruleId];
    if (!rule) {
      throw new LogicError("Выберите правило вывода.");
    }
    if (refs.length !== rule.arity) {
      throw new LogicError(`Правило ${rule.label} требует ссылок: ${rule.arity}.`);
    }
  }

  function orderedPair(refs, predicate) {
    if (predicate(refs[0], refs[1])) return refs;
    if (predicate(refs[1], refs[0])) return [refs[1], refs[0]];
    return null;
  }

  function validateRule(conclusion, premises, ruleId) {
    expectArity(ruleId, premises);

    switch (ruleId) {
      case "ax":
        if (!contextHas(conclusion.ctx, conclusion.conclusion)) {
          throw new LogicError("Для ax заключение должно входить в список гипотез.");
        }
        return true;

      case "impI": {
        const premise = premises[0];
        const goal = conclusion.conclusion;
        if (goal.type !== "imp") {
          throw new LogicError("I→ применимо только к заключению вида A → B.");
        }
        if (!sameFormula(premise.conclusion, goal.right)) {
          throw new LogicError("В посылке I→ справа должна быть правая часть импликации.");
        }
        const expectedCtx = contextMinus(premise.ctx, goal.left);
        if (!contextHas(premise.ctx, goal.left) || !sameContext(expectedCtx, conclusion.ctx)) {
          throw new LogicError("I→ должно снять ровно гипотезу A из Γ, A ⊢ B.");
        }
        return true;
      }

      case "impE": {
        const pair = orderedPair(premises, (impPremise, argPremise) => {
          const imp = impPremise.conclusion;
          return imp.type === "imp"
            && sameContext(impPremise.ctx, argPremise.ctx)
            && sameContext(impPremise.ctx, conclusion.ctx)
            && sameFormula(argPremise.conclusion, imp.left)
            && sameFormula(conclusion.conclusion, imp.right);
        });
        if (!pair) {
          throw new LogicError("E→ требует Γ ⊢ A → B и Γ ⊢ A, чтобы получить Γ ⊢ B.");
        }
        return true;
      }

      case "andI": {
        const goal = conclusion.conclusion;
        if (goal.type !== "and") {
          throw new LogicError("I∧ применимо только к заключению вида A ∧ B.");
        }
        const leftOk = sameContext(premises[0].ctx, conclusion.ctx) && sameFormula(premises[0].conclusion, goal.left);
        const rightOk = sameContext(premises[1].ctx, conclusion.ctx) && sameFormula(premises[1].conclusion, goal.right);
        const swappedOk = sameContext(premises[1].ctx, conclusion.ctx) && sameFormula(premises[1].conclusion, goal.left)
          && sameContext(premises[0].ctx, conclusion.ctx) && sameFormula(premises[0].conclusion, goal.right);
        if (!(leftOk && rightOk) && !swappedOk) {
          throw new LogicError("I∧ требует две посылки Γ ⊢ A и Γ ⊢ B.");
        }
        return true;
      }

      case "andE1":
      case "andE2": {
        const premise = premises[0];
        if (premise.conclusion.type !== "and") {
          throw new LogicError("E∧ применяется к посылке вида Γ ⊢ A ∧ B.");
        }
        if (!sameContext(premise.ctx, conclusion.ctx)) {
          throw new LogicError("В E∧ контекст посылки и заключения должен совпадать.");
        }
        const side = ruleId === "andE1" ? premise.conclusion.left : premise.conclusion.right;
        if (!sameFormula(conclusion.conclusion, side)) {
          throw new LogicError(`Правило ${RULES[ruleId].label} извлекает не эту часть конъюнкции.`);
        }
        return true;
      }

      case "orI1":
      case "orI2": {
        const premise = premises[0];
        const goal = conclusion.conclusion;
        if (goal.type !== "or") {
          throw new LogicError("I∨ применимо только к заключению вида A ∨ B.");
        }
        if (!sameContext(premise.ctx, conclusion.ctx)) {
          throw new LogicError("В I∨ контекст посылки и заключения должен совпадать.");
        }
        const side = ruleId === "orI1" ? goal.left : goal.right;
        if (!sameFormula(premise.conclusion, side)) {
          throw new LogicError(`Правило ${RULES[ruleId].label} вводит дизъюнкцию не с этой стороны.`);
        }
        return true;
      }

      case "orE": {
        const disj = premises[0];
        const leftBranch = premises[1];
        const rightBranch = premises[2];
        const formula = disj.conclusion;
        if (formula.type !== "or") {
          throw new LogicError("Первая посылка E∨ должна иметь вид Γ ⊢ A ∨ B.");
        }
        if (!sameContext(disj.ctx, conclusion.ctx)) {
          throw new LogicError("Контекст дизъюнкции в E∨ должен совпадать с контекстом заключения.");
        }
        if (!sameFormula(leftBranch.conclusion, conclusion.conclusion) || !sameFormula(rightBranch.conclusion, conclusion.conclusion)) {
          throw new LogicError("Обе ветви E∨ должны доказывать одно и то же заключение C.");
        }
        const leftCtx = contextMinus(leftBranch.ctx, formula.left);
        const rightCtx = contextMinus(rightBranch.ctx, formula.right);
        if (!contextHas(leftBranch.ctx, formula.left) || !contextHas(rightBranch.ctx, formula.right)) {
          throw new LogicError("Ветви E∨ должны иметь дополнительные гипотезы A и B.");
        }
        if (!sameContext(leftCtx, conclusion.ctx) || !sameContext(rightCtx, conclusion.ctx)) {
          throw new LogicError("После снятия A и B контексты ветвей E∨ должны стать Γ.");
        }
        return true;
      }

      case "notI": {
        const premise = premises[0];
        const goal = conclusion.conclusion;
        if (goal.type !== "not") {
          throw new LogicError("I¬ применимо только к заключению вида ¬A.");
        }
        if (premise.conclusion.type !== "bottom") {
          throw new LogicError("Для I¬ посылка должна завершаться противоречием ⊥.");
        }
        const expectedCtx = contextMinus(premise.ctx, goal.value);
        if (!contextHas(premise.ctx, goal.value) || !sameContext(expectedCtx, conclusion.ctx)) {
          throw new LogicError("I¬ должно снять гипотезу A из Γ, A ⊢ ⊥.");
        }
        return true;
      }

      case "notE": {
        if (conclusion.conclusion.type !== "bottom") {
          throw new LogicError("E¬ выводит только ⊥.");
        }
        const pair = orderedPair(premises, (aPremise, notPremise) => {
          const neg = notPremise.conclusion;
          return neg.type === "not"
            && sameContext(aPremise.ctx, notPremise.ctx)
            && sameContext(aPremise.ctx, conclusion.ctx)
            && sameFormula(aPremise.conclusion, neg.value);
        });
        if (!pair) {
          throw new LogicError("E¬ требует Γ ⊢ A и Γ ⊢ ¬A.");
        }
        return true;
      }

      case "botE": {
        const premise = premises[0];
        if (premise.conclusion.type !== "bottom") {
          throw new LogicError("E⊥ требует посылку Γ ⊢ ⊥.");
        }
        if (!sameContext(premise.ctx, conclusion.ctx)) {
          throw new LogicError("В E⊥ контекст посылки и заключения должен совпадать.");
        }
        return true;
      }

      case "notNotE": {
        const premise = premises[0];
        const nn = premise.conclusion;
        if (nn.type !== "not" || nn.value.type !== "not") {
          throw new LogicError("¬¬ требует посылку Γ ⊢ ¬¬A.");
        }
        if (!sameContext(premise.ctx, conclusion.ctx) || !sameFormula(nn.value.value, conclusion.conclusion)) {
          throw new LogicError("Снятие двойного отрицания должно получить A из ¬¬A.");
        }
        return true;
      }

      case "tnd": {
        const goal = conclusion.conclusion;
        if (goal.type !== "or" || goal.right.type !== "not" || !sameFormula(goal.left, goal.right.value)) {
          throw new LogicError("TND должно иметь вид Γ ⊢ A ∨ ¬A.");
        }
        return true;
      }

      case "weak": {
        const premise = premises[0];
        if (!sameFormula(premise.conclusion, conclusion.conclusion)) {
          throw new LogicError("Weakening не меняет заключение.");
        }
        if (!contextIsSubset(premise.ctx, conclusion.ctx)) {
          throw new LogicError("Контекст посылки должен входить в расширенный контекст заключения.");
        }
        return true;
      }

      case "cut": {
        const pair = orderedPair(premises, (first, second) => {
          if (!sameFormula(second.conclusion, conclusion.conclusion)) return false;
          if (!sameContext(first.ctx, conclusion.ctx)) return false;
          const reduced = contextMinus(second.ctx, first.conclusion);
          return contextHas(second.ctx, first.conclusion) && sameContext(reduced, conclusion.ctx);
        });
        if (!pair) {
          throw new LogicError("Cut требует Γ ⊢ A и Γ, A ⊢ B, чтобы получить Γ ⊢ B.");
        }
        return true;
      }

      case "forallE": {
        const premise = premises[0];
        const source = premise.conclusion;
        if (source.type !== "forall") {
          throw new LogicError("E∀ применяется к посылке вида Γ ⊢ ∀x.A.");
        }
        if (!sameContext(premise.ctx, conclusion.ctx)) {
          throw new LogicError("В E∀ контекст посылки и заключения должен совпадать.");
        }
        const term = matchInstance(source.body, conclusion.conclusion, source.variable);
        if (!term) {
          throw new LogicError("Заключение E∀ должно быть подстановкой A[t/x].");
        }
        return true;
      }

      case "forallI": {
        const premise = premises[0];
        const goal = conclusion.conclusion;
        if (goal.type !== "forall") {
          throw new LogicError("I∀ применимо только к заключению вида ∀x.A.");
        }
        if (!sameContext(premise.ctx, conclusion.ctx)) {
          throw new LogicError("В I∀ контекст посылки и заключения должен совпадать.");
        }
        const term = matchInstance(goal.body, premise.conclusion, goal.variable);
        if (!term) {
          throw new LogicError("Посылка I∀ должна быть экземпляром A[a/x].");
        }
        if (termOccursInContext(term, conclusion.ctx)) {
          throw new LogicError(`Для I∀ параметр "${term}" должен быть свежим для гипотез Γ.`);
        }
        return true;
      }

      case "existsI": {
        const premise = premises[0];
        const goal = conclusion.conclusion;
        if (goal.type !== "exists") {
          throw new LogicError("I∃ применимо только к заключению вида ∃x.A.");
        }
        if (!sameContext(premise.ctx, conclusion.ctx)) {
          throw new LogicError("В I∃ контекст посылки и заключения должен совпадать.");
        }
        const term = matchInstance(goal.body, premise.conclusion, goal.variable);
        if (!term) {
          throw new LogicError("Посылка I∃ должна быть экземпляром A[t/x].");
        }
        return true;
      }

      case "existsE": {
        const existence = premises[0];
        const branch = premises[1];
        if (existence.conclusion.type !== "exists") {
          throw new LogicError("E∃ требует посылку вида Γ ⊢ ∃x.A.");
        }
        // context of existence premise must match conclusion context
        if (!sameContext(existence.ctx, conclusion.ctx)) {
          throw new LogicError("В E∃ контекст первой посылки должен совпадать с контекстом заключения.");
        }

        // find instance A[a/x] in branch context
        let found = null;
        let foundTerm = null;
        for (const f of branch.ctx) {
          const t = matchInstance(existence.conclusion.body, f, existence.conclusion.variable);
          if (t) {
            found = f;
            foundTerm = t;
            break;
          }
        }
        if (!found) {
          throw new LogicError("Вторая посылка E∃ должна иметь дополнительную гипотезу A[a/x].");
        }

        const reduced = contextMinus(branch.ctx, found);
        if (!sameContext(reduced, conclusion.ctx)) {
          throw new LogicError("После снятия A[a/x] контекст ветви E∃ должен стать Γ (контекст заключения).");
        }

        // a must be fresh for Γ
        if (termOccursInContext(foundTerm, conclusion.ctx) || termOccursInContext(foundTerm, existence.ctx)) {
          throw new LogicError(`Для E∃ параметр "${foundTerm}" должен быть свежим для гипотез Γ.`);
        }

        return true;
      }

      default:
        throw new LogicError(`Правило ${ruleId} пока не реализовано.`);
    }
  }

  function validateProof(lines, targetText) {
    const parsed = [];
    const results = [];
    const target = targetText ? parseSequent(targetText) : null;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const index = i + 1;
      try {
        if (!String(line.sequent || "").trim()) {
          throw new LogicError("Введите секвенцию.");
        }
        const sequent = parseSequent(line.sequent);
        const refs = parseRefs(line.refs);
        const premises = refs.map((ref) => {
          if (ref >= index) {
            throw new LogicError("Ссылаться можно только на предыдущие строки.");
          }
          const premise = parsed[ref - 1];
          if (!premise) {
            throw new LogicError(`Строка ${ref} еще не является корректной.`);
          }
          return premise;
        });
        validateRule(sequent, premises, line.rule);
        parsed.push(sequent);
        results.push({ ok: true, message: "корректно", sequent });
      } catch (error) {
        parsed.push(null);
        results.push({ ok: false, message: error.message });
      }
    }

    const validLines = results.filter((result) => result.ok);
    const lastValid = parsed.length ? parsed[parsed.length - 1] : null;
    const solved = Boolean(target && lastValid && results[results.length - 1].ok && sameSequent(lastValid, target));

    return {
      results,
      solved,
      validCount: validLines.length,
      totalCount: lines.length,
      target
    };
  }

  function normalizeLogicSource(source) {
    return String(source || "")
      .replace(/\\vdash/g, "|-")
      .replace(/\\turnstile/g, "|-")
      .replace(/\\rightarrow/g, "->")
      .replace(/\\Rightarrow/g, "->")
      .replace(/\\implies/g, "->")
      .replace(/\\to/g, "->")
      .replace(/\\wedge/g, "^")
      .replace(/\\land/g, "^")
      .replace(/\\vee/g, " v ")
      .replace(/\\lor/g, " v ")
      .replace(/\\neg/g, "~")
      .replace(/\\lnot/g, "~")
      .replace(/\\bot/g, "bot")
      .replace(/\\perp/g, "bot")
      .replace(/\\forall/g, "forall")
      .replace(/\\exists/g, "exists");
  }

  function matchInstance(pattern, instance, variable) {
    const mapping = { term: null };
    if (!matchFormula(pattern, instance, variable, mapping)) return null;
    return mapping.term || "__same__";
  }

  function matchFormula(pattern, instance, variable, mapping) {
    if (pattern.type !== instance.type) {
      return false;
    }
    if (pattern.type === "atom") {
      return matchAtom(pattern.name, instance.name, variable, mapping);
    }
    if (pattern.type === "bottom") {
      return true;
    }
    if (pattern.type === "not") {
      return matchFormula(pattern.value, instance.value, variable, mapping);
    }
    if (pattern.type === "forall" || pattern.type === "exists") {
      if (pattern.variable !== instance.variable) return false;
      if (pattern.variable === variable) return sameFormula(pattern, instance);
      return matchFormula(pattern.body, instance.body, variable, mapping);
    }
    return matchFormula(pattern.left, instance.left, variable, mapping)
      && matchFormula(pattern.right, instance.right, variable, mapping);
  }

  function matchAtom(patternName, instanceName, variable, mapping) {
    const patternPredicate = parsePredicate(patternName);
    const instancePredicate = parsePredicate(instanceName);

    if (!patternPredicate || !instancePredicate) {
      return patternName === instanceName;
    }
    if (patternPredicate.name !== instancePredicate.name || patternPredicate.args.length !== instancePredicate.args.length) {
      return false;
    }

    return patternPredicate.args.every((arg, index) => {
      return matchTerm(parseTerm(arg), parseTerm(instancePredicate.args[index]), variable, mapping);
    });
  }

  function parsePredicate(source) {
    const text = normalizeTermText(source);
    const open = text.indexOf("(");
    if (open < 1 || !text.endsWith(")")) return null;
    const name = text.slice(0, open);
    const inner = text.slice(open + 1, -1);
    return { name, args: splitTopLevel(inner).map(normalizeTermText) };
  }

  function parseTerm(source) {
    const text = normalizeTermText(source);
    const open = text.indexOf("(");
    if (open < 1 || !text.endsWith(")")) {
      return { name: text, args: null, raw: text };
    }
    const name = text.slice(0, open);
    const inner = text.slice(open + 1, -1);
    return {
      name,
      args: splitTopLevel(inner).map(parseTerm),
      raw: text
    };
  }

  function matchTerm(patternTerm, instanceTerm, variable, mapping) {
    if (!patternTerm.args && patternTerm.name === variable) {
      if (!mapping.term) {
        mapping.term = instanceTerm.raw;
        return true;
      }
      return mapping.term === instanceTerm.raw;
    }

    if (patternTerm.name !== instanceTerm.name) return false;
    if (Boolean(patternTerm.args) !== Boolean(instanceTerm.args)) return false;
    if (!patternTerm.args) return true;
    if (patternTerm.args.length !== instanceTerm.args.length) return false;

    return patternTerm.args.every((arg, index) => {
      return matchTerm(arg, instanceTerm.args[index], variable, mapping);
    });
  }

  function normalizeTermText(source) {
    return String(source || "").replace(/\s+/g, "");
  }

  function termOccursInContext(term, ctx) {
    if (!term || term === "__same__") return false;
    const parsed = parseTerm(normalizeTermText(term));
    if (!parsed.args) {
      // simple identifier: check free variables
      return ctx.some((formula) => freeVars(formula).has(parsed.name));
    }
    // complex term: check for exact free term occurrence in any formula
    return ctx.some((formula) => collectFreeTermStrings(formula).has(parsed.raw));
  }

  function freeVars(formula, bound = new Set()) {
    const result = new Set();

    function collectVarsFromTerm(term) {
      if (!term.args) {
        if (!bound.has(term.name)) result.add(term.name);
        return;
      }
      term.args.forEach(collectVarsFromTerm);
    }

    function walk(f, b) {
      if (f.type === "atom") {
        const pred = parsePredicate(f.name);
        if (!pred) return;
        pred.args.map(parseTerm).forEach(collectVarsFromTerm);
        return;
      }
      if (f.type === "bottom") return;
      if (f.type === "not") return walk(f.value, b);
      if (f.type === "forall" || f.type === "exists") {
        const nb = new Set(b);
        nb.add(f.variable);
        return walk(f.body, nb);
      }
      // binary
      walk(f.left, b);
      walk(f.right, b);
    }

    walk(formula, bound);
    return result;
  }

  function collectFreeTermStrings(formula, bound = new Set()) {
    const set = new Set();

    function termContainsBoundVar(term) {
      if (!term.args) return bound.has(term.name);
      return term.args.some(termContainsBoundVar);
    }

    function walk(f, b) {
      if (f.type === "atom") {
        const pred = parsePredicate(f.name);
        if (!pred) return;
        pred.args.map(parseTerm).forEach((t) => {
          if (!termContainsBoundVar(t)) set.add(t.raw);
        });
        return;
      }
      if (f.type === "bottom") return;
      if (f.type === "not") return walk(f.value, b);
      if (f.type === "forall" || f.type === "exists") {
        const nb = new Set(b);
        nb.add(f.variable);
        return walk(f.body, nb);
      }
      walk(f.left, b);
      walk(f.right, b);
    }

    walk(formula, bound);
    return set;
  }

  function escapeRegExp(source) {
    return String(source).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const api = {
    RULES,
    LogicError,
    tokenize,
    parseFormula,
    parseSequent,
    parseRefs,
    normalizeLogicSource,
    matchInstance,
    canonical,
    sameFormula,
    sameContext,
    sameSequent,
    formatFormula,
    formatSequent,
    validateRule,
    validateProof
  };

  global.LogicCore = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
