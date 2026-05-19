import { el, plural } from "../utils/dom.js";
import { navigate } from "../router.js";
import { mathHTML } from "../components/mathRenderer.js";
import { proofEditor } from "../components/proofEditor.js";
import { appState, clearReport, currentLines, currentReport, setCurrentLines, setReport } from "../state.js";
import { getUser, logout } from "../services/auth.js";

const Core = window.LogicCore;

export function taskView({ exercise, onRerender }) {
  const lines = currentLines(exercise);
  const report = currentReport(exercise.id);
  const focusedInputRef = {
    get current() {
      return appState.focusedInput;
    },
    set current(value) {
      appState.focusedInput = value;
    }
  };

  return el("main", { className: "screen task-screen" }, [
    topBar(exercise),
    el("section", { className: "task-layout" }, [
      el("aside", { className: "task-aside" }, [
        taskSummary(exercise),
        rulesPanel(exercise),
        notationPanel()
      ]),
      proofEditor({
        exercise,
        lines,
        report,
        focusedInputRef,
        onDirty: () => {
          clearReport(exercise.id);
        },
        onStructureChange: () => {
          clearReport(exercise.id);
          onRerender();
        },
        onValidate: () => {
          const report = Core.validateProof(lines, exercise.target);
          setReport(exercise.id, report);
          (async () => {
            try {
              const token = typeof window !== 'undefined' ? window.localStorage.getItem('logic_auth_token') : null;
              const headers = { 'Content-Type': 'application/json' };
              if (token) headers.Authorization = `Bearer ${token}`;
              await fetch('/api/submissions', {
                method: 'POST',
                headers,
                body: JSON.stringify({ exerciseId: exercise.id, lines, report, solved: report.solved })
              });
            } catch (e) {
              // ignore
            }
          })();
          onRerender();
        },
        onLoadSample: () => {
          const sample = exercise.starter?.length
            ? exercise.starter.map((line) => ({ ...line }))
            : [{ sequent: "", rule: exercise.allowedRules[0] || "ax", refs: "" }];
          setCurrentLines(exercise, sample);
          onRerender();
        }
      })
    ])
  ]);
}

function topBar(exercise) {
  const user = getUser();
  const isAdmin = user && user.role === 'admin';

  return el("header", { className: "topbar" }, [
    el("button", { className: "secondary-button", onClick: () => navigate("#/") }, "← Каталог"),
    el("div", { className: "topbar-title" }, [
      el("span", {}, `${exercise.stage} · уровень ${exercise.level}`),
      el("h1", {}, exercise.title)
    ]),
    el("div", { className: "topbar-actions" }, [
      isAdmin ? el("a", { className: "secondary-button", href: "#/builder" }, "Конструктор") : null,
      el("a", { className: "secondary-button", href: "#/guide" }, "Гайд"),
      el("a", { className: "secondary-button", href: "#/rules" }, "Правила"),
      (function () {
        const user = getUser();
        if (!user) return el("a", { className: "text-link", href: "#/login" }, "Войти");
        return [el("span", {}, user.username), el("button", { className: "secondary-button", onClick: () => { logout(); navigate('#/'); } }, "Выйти")];
      })()
    ])
  ]);
}

function taskSummary(exercise) {
  return el("section", { className: "info-panel" }, [
    el("span", { className: "section-label" }, "Цель"),
    el("div", { className: "target-formula", html: mathHTML(exercise.target) }),
    el("p", {}, exercise.description),
    el("div", { className: "fact-list" }, [
      el("span", {}, exercise.difficulty),
      el("span", {}, exercise.source),
      el("span", {}, `${exercise.allowedRules.length} ${plural(exercise.allowedRules.length, "правило", "правила", "правил")}`)
    ]),
    el("div", { className: "hint-box" }, taskHint(exercise))
  ]);
}

function rulesPanel(exercise) {
  return el("section", { className: "info-panel" }, [
    el("span", { className: "section-label" }, "Разрешенные правила"),
    el("div", { className: "rule-list" }, exercise.allowedRules.map((ruleId) => {
      const rule = Core.RULES[ruleId];
      return el("div", { className: "rule-item" }, [
        el("code", {}, rule ? rule.label : ruleId),
        el("span", {}, rule ? rule.description : "Пользовательское правило.")
      ]);
    }))
  ]);
}

function notationPanel() {
  const pairs = [
    ["вывод", "|- или \\vdash"],
    ["импликация", "-> или \\to"],
    ["отрицание", "~p или \\neg p"],
    ["конъюнкция", "p ^ q или \\land"],
    ["дизъюнкция", "p v q или \\lor"],
    ["кванторы", "\\forall x.A, \\exists x.A"],
    ["ложь", "bot или \\bot"]
  ];

  return el("section", { className: "info-panel" }, [
    el("span", { className: "section-label" }, "Ввод формул"),
    el("div", { className: "notation-grid" }, pairs.flatMap(([name, value]) => [
      el("span", {}, name),
      el("code", {}, value)
    ]))
  ]);
}

function taskHint(exercise) {
  if (exercise.topic === "Исчисление предикатов") {
    return "Следите за подстановкой термов и свежестью параметров при I∀.";
  }
  if (exercise.topic === "Структурные правила") {
    return "Здесь главным объектом проверки становится контекст Γ: что добавлено, снято или передано через cut.";
  }
  if (exercise.topic === "Классическая логика") {
    return "Классический ход обычно начинается с TND или снятия двойного отрицания.";
  }
  if (exercise.topic === "Интуиционистская логика") {
    return "TND недоступен: отрицания раскрываются через вывод противоречия ⊥.";
  }
  return "Если цель имеет вид A → B, попробуйте сначала предположить A и доказать B.";
}
