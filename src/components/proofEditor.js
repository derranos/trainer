import { el, plural } from "../utils/dom.js";
import { mathHTML, normalizeInputSymbols } from "./mathRenderer.js";

const Core = window.LogicCore;

const SYMBOLS = [
  ["⊢", " ⊢ "],
  ["→", " → "],
  ["¬", "¬"],
  ["∧", " ∧ "],
  ["∨", " ∨ "],
  ["⊥", "⊥"],
  ["∀", "∀x."],
  ["∃", "∃x."]
];

export function proofEditor({
  exercise,
  lines,
  report,
  focusedInputRef,
  onDirty,
  onStructureChange,
  onValidate,
  onLoadSample,
  context = "task"
}) {
  return el("section", { className: "proof-workbench" }, [
    header(exercise, lines, onValidate, onLoadSample),
    smartCoach(exercise, lines, report, context),
    symbolBar(focusedInputRef),
    el("div", { className: "proof-card-list" }, lines.map((line, index) => proofRow({
      exercise,
      line,
      index,
      result: report?.results?.[index],
      lines,
      focusedInputRef,
      onDirty,
      onStructureChange
    }))),
    el("div", { className: "proof-toolbar-bottom" }, [
      el("button", { className: "secondary-button", onClick: () => addLine(exercise, lines, onStructureChange) }, "+ Добавить строку"),
      el("button", { className: "primary-button", onClick: onValidate }, "Проверить доказательство")
    ]),
    resultBox(report),
    derivationGuide(lines, report)
  ]);
}

function header(exercise, lines, onValidate, onLoadSample) {
  return el("div", { className: "workbench-head" }, [
    el("div", {}, [
      el("span", { className: "section-label" }, "Рабочее место"),
      el("h2", {}, "Доказательство"),
      el("p", {}, `${lines.length} ${plural(lines.length, "строка", "строки", "строк")} · цель всегда перед глазами`)
    ]),
    el("div", { className: "goal-summary compact" }, [
      el("span", {}, "Цель"),
      el("div", { html: mathHTML(exercise.target || "|- A") })
    ]),
    el("div", { className: "workbench-actions" }, [
      el("button", { className: "secondary-button", onClick: onLoadSample }, "Стартовый шаблон"),
      el("button", { className: "primary-button", onClick: onValidate }, "Проверить")
    ])
  ]);
}

function proofRow({ exercise, line, index, result, lines, focusedInputRef, onDirty, onStructureChange }) {
  const preview = liveFormulaPreview(line);
  const ruleInfo = el("p", { className: "rule-help" }, ruleDescription(line.rule));
  const refsId = `refs-${index + 1}-${exercise.id || "draft"}`;

  const sequentInput = el("input", {
    className: "proof-input",
    value: line.sequent,
    placeholder: index === 0 ? "например: p ⊢ p" : "следующая секвенция",
    onInput: (event) => {
      const before = event.target.value;
      const normalized = normalizeInputSymbols(before);
      if (normalized !== before) {
        const oldPosition = event.target.selectionStart || normalized.length;
        event.target.value = normalized;
        event.target.selectionStart = event.target.selectionEnd = Math.min(oldPosition, normalized.length);
      }
      line.sequent = event.target.value;
      refreshPreview(preview, line.sequent);
      markDirty(event.target);
      onDirty();
    },
    onFocus: (event) => {
      focusedInputRef.current = event.target;
    }
  });

  const refsInput = el("input", {
    className: "refs-input",
    value: line.refs,
    list: refsId,
    placeholder: refsPlaceholder(index, line.rule),
    onInput: (event) => {
      line.refs = event.target.value;
      markDirty(event.target);
      onDirty();
    },
    onFocus: (event) => {
      focusedInputRef.current = event.target;
    }
  });

  const select = ruleSelect(exercise.allowedRules, line, () => {
    ruleInfo.textContent = ruleDescription(line.rule);
    refsInput.placeholder = refsPlaceholder(index, line.rule);
    markDirty(select);
    onDirty();
  });

  return el("article", { className: `proof-row-card ${result ? (result.ok ? "ok" : "error") : "idle"}` }, [
    el("div", { className: "proof-row-index" }, [
      el("strong", {}, String(index + 1)),
      statusPill(result)
    ]),
    el("div", { className: "proof-row-main" }, [
      el("label", { className: "proof-field wide" }, [
        el("span", {}, "Секвенция"),
        sequentInput,
        preview
      ]),
      el("div", { className: "proof-row-controls" }, [
        el("label", { className: "proof-field" }, [
          el("span", {}, "Правило"),
          select,
          ruleInfo
        ]),
        el("label", { className: "proof-field" }, [
          el("span", {}, "Ссылки"),
          refsInput,
          refsDatalist(refsId, lines, index),
          el("small", {}, "Номера предыдущих строк, например: 1, 2.")
        ])
      ])
    ]),
    el("div", { className: "proof-row-actions" }, [
      el("button", {
        className: "row-remove",
        title: "Удалить строку",
        onClick: () => {
          if (lines.length === 1) {
            lines[0] = { sequent: "", rule: exercise.allowedRules[0] || "ax", refs: "" };
          } else {
            lines.splice(index, 1);
          }
          onStructureChange();
        }
      }, "×")
    ])
  ]);
}

function ruleSelect(allowedRules, line, onChange) {
  const select = el("select", {
    className: "rule-select",
    onChange: (event) => {
      line.rule = event.target.value;
      onChange();
    }
  });

  allowedRules.forEach((ruleId) => {
    const rule = Core.RULES[ruleId];
    const option = el("option", { value: ruleId }, rule ? `${rule.label} · ${shortRuleName(ruleId)}` : ruleId);
    if (line.rule === ruleId) option.selected = true;
    select.appendChild(option);
  });
  return select;
}

function refsDatalist(id, lines, index) {
  const previous = lines.slice(0, index);
  return el("datalist", { id }, previous.map((line, i) => {
    return el("option", { value: String(i + 1) }, line.sequent || `строка ${i + 1}`);
  }));
}

function refsPlaceholder(index, ruleId) {
  const arity = Core.RULES[ruleId]?.arity ?? 0;
  if (arity === 0) return "не нужны";
  if (index === 0) return "сначала нужна предыдущая строка";
  return arity === 1 ? "например: 1" : "например: 1, 2";
}

function statusPill(result) {
  if (!result) return el("span", { className: "status-pill idle" }, "не проверено");
  return el("span", { className: `status-pill ${result.ok ? "ok" : "error"}` }, result.ok ? "верно" : "ошибка");
}

function smartCoach(exercise, lines, report, context) {
  const focus = buildFocus(exercise, lines, report, context);
  return el("aside", { className: `coach-card ${focus.kind}` }, [
    el("div", {}, [
      el("span", { className: "section-label" }, focus.label),
      el("h3", {}, focus.title),
      el("p", {}, focus.text)
    ]),
    focus.extra ? el("div", { className: "coach-extra" }, focus.extra) : null
  ]);
}

function buildFocus(exercise, lines, report, context) {
  if (report?.solved) {
    return {
      kind: "ok",
      label: "Готово",
      title: context === "builder" ? "Эталон доказывает цель" : "Задача решена",
      text: `Корректных строк: ${report.validCount} из ${report.totalCount}. Последняя строка совпала с целью.`
    };
  }

  const badIndex = report?.results?.findIndex((item) => !item.ok) ?? -1;
  if (badIndex >= 0) {
    const message = report.results[badIndex].message;
    return {
      kind: "error",
      label: "Что исправить",
      title: `Посмотрите строку ${badIndex + 1}`,
      text: humanizeError(message),
      extra: el("code", {}, message)
    };
  }

  const authorHint = Array.isArray(exercise.hints) && exercise.hints.length ? exercise.hints[0] : null;
  const next = suggestNextStep(exercise, lines);
  return {
    kind: "idle",
    label: "Следующий шаг",
    title: next.title,
    text: next.text,
    extra: authorHint ? el("span", {}, `Подсказка автора: ${authorHint}`) : null
  };
}

function suggestNextStep(exercise, lines) {
  const last = lines[lines.length - 1];
  if (!String(last?.sequent || "").trim()) {
    return {
      title: "Заполните пустую строку",
      text: "Слева пишутся гипотезы, справа после ⊢ пишется выводимая формула. Начать часто проще с ax."
    };
  }

  try {
    const target = Core.parseSequent(exercise.target);
    if (target.conclusion.type === "imp") {
      return {
        title: "Цель похожа на импликацию",
        text: "Для A → B обычно удобно временно добавить A слева от ⊢, доказать B, а затем применить I→."
      };
    }
    if (target.conclusion.type === "and") {
      return {
        title: "Цель похожа на конъюнкцию",
        text: "Для A ∧ B обычно нужно отдельно получить A и B, затем объединить их правилом I∧."
      };
    }
    if (target.conclusion.type === "not") {
      return {
        title: "Цель похожа на отрицание",
        text: "Для ¬A часто начинают с временной гипотезы A и выводят противоречие ⊥."
      };
    }
  } catch (_) {
    return {
      title: "Проверьте цель задачи",
      text: "Цель пока не распознается как секвенция. Используйте вид Γ ⊢ A или |- A."
    };
  }

  return {
    title: "Проверьте текущее доказательство",
    text: "Когда строка выглядит правдоподобно, нажмите «Проверить»: система покажет первую точную проблему."
  };
}

function humanizeError(message) {
  const text = String(message || "");
  if (text.includes("Ссылка") || text.includes("ссыл")) return "Проверьте поле «Ссылки»: нужны номера уже существующих предыдущих строк.";
  if (text.includes("ax")) return "Для ax формула справа от ⊢ должна уже быть среди гипотез слева.";
  if (text.includes("I→")) return "Для I→ посылка должна доказывать правую часть импликации при добавленной левой части как гипотезе.";
  if (text.includes("E→")) return "Для E→ нужны две строки: импликация A → B и отдельно доказанное A.";
  if (text.includes("контекст") || text.includes("Контекст")) return "Сравните гипотезы слева от ⊢: правило требует, чтобы контексты совпадали или менялись строго определенным образом.";
  if (text.includes("квантор") || text.includes("∀") || text.includes("∃")) return "В правилах с кванторами проверьте подстановку терма и свежесть переменной.";
  if (text.includes("Пустая") || text.includes("Введите")) return "Заполните секвенцию в формате «гипотезы ⊢ вывод».";
  return "Правило выбрано верно только тогда, когда текущая строка точно следует из указанных ссылок.";
}

function symbolBar(focusedInputRef) {
  return el("div", { className: "symbol-strip" }, [
    el("span", {}, "Вставить символ"),
    ...SYMBOLS.map(([label, value]) => {
      return el("button", {
        className: "symbol-button",
        title: `Вставить ${label}`,
        onClick: () => insertSymbol(focusedInputRef, value)
      }, label);
    })
  ]);
}

function insertSymbol(focusedInputRef, value) {
  const input = focusedInputRef.current || document.querySelector(".proof-input");
  if (!input) return;

  const start = input.selectionStart || 0;
  const end = input.selectionEnd || start;
  input.value = `${input.value.slice(0, start)}${value}${input.value.slice(end)}`;
  input.focus();
  input.selectionStart = input.selectionEnd = start + value.length;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function addLine(exercise, lines, onChange) {
  lines.push({ sequent: "", rule: exercise.allowedRules[0] || "ax", refs: "" });
  onChange();
}

function resultBox(report) {
  if (!report) {
    return el("div", { className: "result" }, "Заполните строки и нажмите «Проверить». Ошибки появятся прямо рядом со строками.");
  }

  const text = report.solved
    ? `Цель доказана: корректных строк ${report.validCount} из ${report.totalCount}.`
    : `Пока не доказано: корректных строк ${report.validCount} из ${report.totalCount}. Последняя корректная строка должна совпасть с целью.`;

  return el("div", { className: `result ${report.solved ? "ok" : "error"}` }, text);
}

function liveFormulaPreview(line) {
  const hasText = Boolean(String(line.sequent || "").trim());
  return el("div", { className: `formula-preview ${hasText ? "" : "empty"}` }, [
    el("span", {}, "Как это читается"),
    el("div", { className: "formula-preview-math", html: mathHTML(hasText ? line.sequent : "Γ ⊢ A") })
  ]);
}

function refreshPreview(preview, source) {
  const hasText = Boolean(String(source || "").trim());
  preview.className = `formula-preview ${hasText ? "" : "empty"}`;
  const formulaNode = preview.querySelector(".formula-preview-math");
  if (formulaNode) formulaNode.innerHTML = mathHTML(hasText ? source : "Γ ⊢ A");
}

function markDirty(origin) {
  const workbench = origin.closest(".proof-workbench");
  if (!workbench) return;

  workbench.querySelectorAll(".status-pill").forEach((pill) => {
    pill.className = "status-pill idle";
    pill.textContent = "не проверено";
  });

  const result = workbench.querySelector(".result");
  if (result) {
    result.className = "result";
    result.textContent = "Есть изменения. Нажмите «Проверить», чтобы обновить статусы.";
  }
}

function derivationGuide(lines, report) {
  return el("aside", { className: "derivation-card" }, [
    el("div", { className: "derivation-head" }, [
      el("div", {}, [
        el("div", { className: "section-label" }, "Схема вывода"),
        el("p", {}, "Ниже каждая строка показана как маленькое правило вывода: посылки сверху, заключение снизу.")
      ])
    ]),
    el("div", { className: "derivation-list" }, lines.map((line, index) => inferenceBlock(line, index, lines, report?.results?.[index])))
  ]);
}

function inferenceBlock(line, index, lines, result) {
  const refs = safeRefs(line.refs);
  const rule = Core.RULES[line.rule]?.label || line.rule || "rule";
  const state = result ? (result.ok ? "ok" : "error") : "idle";
  const premiseNodes = refs.length
    ? refs.map((ref) => premiseChip(ref, lines[ref - 1]))
    : [el("div", { className: "premise-chip muted" }, [
      el("strong", {}, "0"),
      el("span", {}, axiomText(line.rule))
    ])];

  return el("div", { className: `inference-block ${state}` }, [
    el("div", { className: "inference-index" }, [
      el("strong", {}, String(index + 1)),
      el("span", {}, result ? (result.ok ? "корректно" : "есть ошибка") : "ожидает проверки")
    ]),
    el("div", { className: "inference-body" }, [
      el("div", { className: "premise-row" }, premiseNodes),
      el("div", { className: "rule-bar" }, [
        el("span", {}, ""),
        el("code", {}, rule),
        el("span", {}, "")
      ]),
      el("div", { className: "conclusion-row" }, [
        el("span", { className: "line-badge" }, `строка ${index + 1}`),
        el("div", { className: "conclusion-formula", html: mathHTML(line.sequent || "Γ ⊢ A") })
      ])
    ])
  ]);
}

function premiseChip(ref, line) {
  return el("div", { className: "premise-chip" }, [
    el("strong", {}, String(ref)),
    el("span", { html: mathHTML(line?.sequent || "Γ ⊢ A") })
  ]);
}

function axiomText(ruleId) {
  if (ruleId === "tnd") return "A ∨ ¬A";
  if (ruleId === "ax") return "A уже есть среди гипотез";
  return "без ссылок";
}

function safeRefs(value) {
  const text = String(value || "").trim();
  if (!text) return [];
  return text.split(/[,\s]+/).filter(Boolean).filter((part) => /^\d+$/.test(part));
}

function ruleDescription(ruleId) {
  return Core.RULES[ruleId]?.description || "Выберите правило, которое объясняет эту строку.";
}

function shortRuleName(ruleId) {
  const names = {
    ax: "аксиома",
    impI: "ввести →",
    impE: "убрать →",
    andI: "ввести ∧",
    andE1: "левая ∧",
    andE2: "правая ∧",
    orI1: "левая ∨",
    orI2: "правая ∨",
    orE: "разбор ∨",
    notI: "ввести ¬",
    notE: "противоречие",
    botE: "из ⊥",
    tnd: "исключенное третье",
    notNotE: "снять ¬¬",
    weak: "ослабление",
    cut: "сечение",
    forallE: "убрать ∀",
    forallI: "ввести ∀",
    existsI: "ввести ∃",
    existsE: "убрать ∃"
  };
  return names[ruleId] || ruleId;
}
