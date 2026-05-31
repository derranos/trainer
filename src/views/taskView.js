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
    taskHero(exercise, report),
    el("section", { className: "task-layout" }, [
      el("aside", { className: "task-aside" }, [
        taskSummary(exercise),
        studentHintsPanel(exercise),
        rulesPanel(exercise),
        notationPanel()
      ]),
      proofEditor({
        exercise,
        lines,
        report,
        focusedInputRef,
        context: "task",
        onDirty: () => {
          clearReport(exercise.id);
        },
        onStructureChange: () => {
          clearReport(exercise.id);
          onRerender();
        },
        onValidate: () => {
          const nextReport = Core.validateProof(lines, exercise.target);
          setReport(exercise.id, nextReport);
          submitAttempt(exercise, lines, nextReport);
          onRerender();
        },
        onLoadSample: () => {
          const sample = [{ sequent: "", rule: exercise.allowedRules[0] || "ax", refs: "" }];
          setCurrentLines(exercise, sample);
          onRerender();
        }
      })
    ])
  ]);
}

function topBar(exercise) {
  const user = getUser();
  const isAdmin = user && user.role === "admin";

  return el("header", { className: "topbar" }, [
    el("button", { className: "secondary-button", onClick: () => navigate("#/") }, "← Каталог"),
    el("div", { className: "topbar-title" }, [
      el("span", {}, `${exercise.stage} · уровень ${exercise.level}`),
      el("h1", {}, exercise.title)
    ]),
    el("div", { className: "topbar-actions" }, [
      isAdmin ? el("a", { className: "secondary-button", href: `#/builder/edit/${exercise.id}` }, "Редактировать") : null,
      isAdmin ? el("a", { className: "secondary-button", href: `#/builder/copy/${exercise.id}` }, "Копировать") : null,
      el("a", { className: "secondary-button", href: "#/guide" }, "Гайд"),
      el("a", { className: "secondary-button", href: "#/rules" }, "Правила"),
      user ? [
        el("span", { className: "account-name" }, user.username),
        el("button", { className: "secondary-button", onClick: () => { logout(); navigate("#/"); } }, "Выйти")
      ] : el("a", { className: "text-link", href: "#/login" }, "Войти")
    ])
  ]);
}

function taskHero(exercise, report) {
  return el("section", { className: `task-hero ${report?.solved ? "solved" : ""}` }, [
    el("div", {}, [
      el("span", { className: "section-label" }, "Задача"),
      el("h2", {}, exercise.learningGoal || exercise.description || "Постройте формальное доказательство"),
      el("p", {}, report?.solved
        ? "Отлично: доказательство прошло проверку и последняя строка совпала с целью."
        : "Заполняйте строки снизу, выбирайте правило и указывайте предыдущие строки как ссылки. Проверка объяснит первую ошибку.")
    ]),
    el("div", { className: "goal-summary" }, [
      el("span", {}, "Доказать"),
      el("div", { html: mathHTML(exercise.target) })
    ])
  ]);
}

function taskSummary(exercise) {
  return el("section", { className: "info-panel" }, [
    el("span", { className: "section-label" }, "Смысл"),
    el("p", {}, exercise.description),
    exercise.learningGoal ? el("div", { className: "hint-box" }, exercise.learningGoal) : null,
    el("div", { className: "fact-list" }, [
      el("span", {}, exercise.difficulty),
      el("span", {}, exercise.topic),
      el("span", {}, `${exercise.allowedRules.length} ${plural(exercise.allowedRules.length, "правило", "правила", "правил")}`)
    ]),
    exercise.tags?.length ? el("div", { className: "tag-row" }, exercise.tags.map((tag) => el("span", {}, tag))) : null
  ]);
}

function studentHintsPanel(exercise) {
  const hints = Array.isArray(exercise.hints) && exercise.hints.length ? exercise.hints : [topicHint(exercise)];
  return el("section", { className: "info-panel" }, [
    el("span", { className: "section-label" }, "Мягкие подсказки"),
    el("div", { className: "hint-list" }, hints.map((hint, index) => el("details", { open: index === 0 }, [
      el("summary", {}, `Подсказка ${index + 1}`),
      el("p", {}, hint)
    ])))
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
    el("span", { className: "section-label" }, "Можно вводить так"),
    el("div", { className: "notation-grid" }, pairs.flatMap(([name, value]) => [
      el("span", {}, name),
      el("code", {}, value)
    ]))
  ]);
}

function topicHint(exercise) {
  const topic = String(exercise.topic || "");
  if (topic.includes("предикат") || topic.includes("Предикат")) {
    return "Следите за подстановкой термов и свежестью переменных в правилах с кванторами.";
  }
  if (topic.includes("Структур")) {
    return "В структурных правилах главный объект проверки — контекст слева от ⊢.";
  }
  if (topic.includes("Классичес")) {
    return "Классический ход часто начинается с TND или снятия двойного отрицания.";
  }
  if (topic.includes("Интуиционист")) {
    return "Здесь нельзя просто использовать закон исключенного третьего: отрицания раскрываются через противоречие.";
  }
  return "Если цель имеет вид A → B, попробуйте временно предположить A и доказать B.";
}

async function submitAttempt(exercise, lines, report) {
  try {
    const token = typeof window !== "undefined" ? window.localStorage.getItem("logic_auth_token") : null;
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    await fetch("/api/submissions", {
      method: "POST",
      headers,
      body: JSON.stringify({ exerciseId: exercise.id, lines, report, solved: report.solved })
    });
  } catch (_) {
    // Submissions are analytics only; solving should never fail because of them.
  }
}
