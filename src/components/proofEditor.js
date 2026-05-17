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
  ["∃", "∃x."],
  ["λ", "λ"]
];

export function proofEditor({
  exercise,
  lines,
  report,
  focusedInputRef,
  onDirty,
  onStructureChange,
  onValidate,
  onLoadSample
}) {
  const body = el("tbody");

  lines.forEach((line, index) => {
    body.appendChild(proofRow({
      exercise,
      line,
      index,
      result: report?.results?.[index],
      lines,
      focusedInputRef,
      onDirty,
      onStructureChange
    }));
  });

  return el("section", { className: "proof-workbench" }, [
    el("div", { className: "workbench-head" }, [
      el("div", {}, [
        el("h2", {}, "Доказательство"),
        el("p", {}, `${lines.length} ${plural(lines.length, "строка", "строки", "строк")} · проверка каждого шага`)
      ]),
      el("div", { className: "workbench-actions" }, [
        el("button", { className: "secondary-button", onClick: () => addLine(exercise, lines, onStructureChange) }, "+ строка"),
        el("button", { className: "secondary-button", onClick: onLoadSample }, "Эталонный пример"),
        el("button", { className: "primary-button", onClick: onValidate }, "Проверить")
      ])
    ]),
    symbolBar(focusedInputRef),
    el("div", { className: "proof-table-wrap" }, [
      el("table", { className: "proof-table" }, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { className: "col-num" }, "#"),
            el("th", {}, "Секвенция"),
            el("th", { className: "col-rule" }, "Правило"),
            el("th", { className: "col-refs" }, "Ссылки"),
            el("th", { className: "col-status" }, "Статус"),
            el("th", { className: "col-action" }, "")
          ])
        ]),
        body
      ])
    ]),
    resultBox(report),
    derivationGuide(lines, report)
  ]);
}

function proofRow({ exercise, line, index, result, lines, focusedInputRef, onDirty, onStructureChange }) {
  const preview = liveFormulaPreview(line);
  const sequentInput = el("input", {
    className: "proof-input",
    value: line.sequent,
    placeholder: "например: p |- p",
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
    placeholder: "1, 2",
    onInput: (event) => {
      line.refs = event.target.value;
      markDirty(event.target);
      onDirty();
    },
    onFocus: (event) => {
      focusedInputRef.current = event.target;
    }
  });

  return el("tr", {}, [
    el("td", { className: "row-num" }, String(index + 1)),
    el("td", {}, [
      sequentInput,
      preview
    ]),
    el("td", {}, ruleSelect(exercise.allowedRules, line, onDirty)),
    el("td", {}, refsInput),
    el("td", {}, statusPill(result)),
    el("td", {}, el("button", {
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
    }, "×"))
  ]);
}

function ruleSelect(allowedRules, line, onChange) {
  const select = el("select", {
    className: "rule-select",
    onChange: (event) => {
      line.rule = event.target.value;
      markDirty(event.target);
      onChange();
    }
  });

  allowedRules.forEach((ruleId) => {
    const rule = Core.RULES[ruleId];
    const option = el("option", { value: ruleId }, rule ? rule.label : ruleId);
    if (line.rule === ruleId) option.selected = true;
    select.appendChild(option);
  });

  return select;
}

function statusPill(result) {
  if (!result) return el("span", { className: "status-pill idle" }, "не проверено");
  return el("span", { className: `status-pill ${result.ok ? "ok" : "error"}` }, result.message);
}

function symbolBar(focusedInputRef) {
  return el("div", { className: "symbol-strip" }, SYMBOLS.map(([label, value]) => {
    return el("button", {
      className: "symbol-button",
      title: `Вставить ${label}`,
      onClick: () => insertSymbol(focusedInputRef, value)
    }, label);
  }));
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
    return el("div", { className: "result" }, "Заполните строки и нажмите «Проверить».");
  }

  const text = report.solved
    ? `Цель доказана: корректных строк ${report.validCount} из ${report.totalCount}.`
    : `Пока не доказано: корректных строк ${report.validCount} из ${report.totalCount}. Последняя корректная строка должна совпасть с целью.`;

  return el("div", { className: `result ${report.solved ? "ok" : "error"}` }, text);
}

function liveFormulaPreview(line) {
  const hasText = Boolean(String(line.sequent || "").trim());
  return el("div", { className: `formula-preview ${hasText ? "" : "empty"}` }, [
    el("span", {}, "LaTeX-превью"),
    el("div", { className: "formula-preview-math", html: mathHTML(hasText ? line.sequent : "Γ ⊢ A") })
  ]);
}

function refreshPreview(preview, source) {
  const hasText = Boolean(String(source || "").trim());
  preview.className = `formula-preview ${hasText ? "" : "empty"}`;
  const formulaNode = preview.querySelector(".formula-preview-math");
  if (formulaNode) {
    formulaNode.innerHTML = mathHTML(hasText ? source : "Γ ⊢ A");
  }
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
    result.textContent = "Изменения еще не проверены.";
  }
}

function derivationGuide(lines, report) {
  const focus = buildFocus(lines, report);
  return el("aside", { className: "derivation-card" }, [
    el("div", { className: "derivation-head" }, [
      el("div", {}, [
        el("div", { className: "section-label" }, "Схема вывода"),
        el("p", {}, "Каждая строка показана как применение правила: посылки сверху, черта вывода, результат снизу.")
      ]),
      focus ? el("div", { className: `next-step ${focus.kind}` }, focus.text) : null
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
      el("strong", {}, "схема"),
      el("span", {}, axiomText(line.rule))
    ])];

  return el("div", { className: `inference-block ${state}` }, [
    el("div", { className: "inference-index" }, [
      el("strong", {}, String(index + 1)),
      el("span", {}, result ? result.message : "ожидает проверки")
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
  if (ruleId === "ax") return "A ∈ Γ";
  return "без посылок";
}

function safeRefs(value) {
  const text = String(value || "").trim();
  if (!text) return [];
  return text.split(/[,\s]+/).filter(Boolean).filter((part) => /^\d+$/.test(part));
}

function buildFocus(lines, report) {
  if (!lines.length) {
    return { kind: "idle", text: "Начните с аксиомы или с правила, которое соответствует форме цели." };
  }

  if (!report) {
    const last = lines[lines.length - 1];
    if (!String(last.sequent || "").trim()) {
      return { kind: "idle", text: "Заполните пустую строку: слева гипотезы Γ, справа цель после ⊢." };
    }
    return { kind: "idle", text: "Нажмите «Проверить», чтобы увидеть, какое правило применено корректно." };
  }

  const badIndex = report.results.findIndex((item) => !item.ok);
  if (badIndex >= 0) {
    return { kind: "error", text: `Исправьте строку ${badIndex + 1}: ${report.results[badIndex].message}` };
  }
  if (report.solved) {
    return { kind: "ok", text: "Доказательство завершено: последняя строка совпала с целью." };
  }
  return { kind: "idle", text: "Все строки корректны, но последняя секвенция еще не является целью задачи." };
}
