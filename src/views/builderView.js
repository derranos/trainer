import { proofEditor } from "../components/proofEditor.js";
import { mathHTML, normalizeInputSymbols } from "../components/mathRenderer.js";
import { navigate } from "../router.js";
import { saveExercise } from "../services/exerciseSaver.js";
import { appState } from "../state.js";
import { el, groupBy } from "../utils/dom.js";
import { getUser } from "../services/auth.js";

const Core = window.LogicCore;

const draft = {
  id: "",
  title: "",
  topic: "Схемы доказательств",
  stage: "7. Схемы доказательств",
  difficulty: "Сложная",
  level: 21,
  source: "Пользовательская задача",
  target: "",
  description: "",
  allowedRules: ["ax", "impI", "impE", "andI", "andE1", "andE2", "orI1", "orI2", "orE", "notI", "notE", "botE"],
  starter: [{ sequent: "", rule: "ax", refs: "" }]
};

let builderReport = null;
let saveState = { type: "idle", message: "Заполните поля, проверьте эталонное решение и сохраните задачу." };

export function builderView({ manifest, onSaved, onRerender }) {
  const user = getUser();
  if (!user || user.role !== 'admin') {
    return el('main', { className: 'screen builder-screen' }, [
      el('header', { className: 'topbar' }, [
        el('button', { className: 'secondary-button', onClick: () => navigate('#/') }, '← Каталог'),
        el('div', { className: 'topbar-title' }, [el('span', {}, 'Редактор курса'), el('h1', {}, 'Доступ запрещён')])
      ]),
      el('section', { className: 'login-container' }, [
        el('div', { className: 'login-panel' }, [
          el('h2', {}, 'Нужен вход администратора'),
          el('p', {}, 'Создание задач доступно только после входа в админский аккаунт. Без входа можно решать задачи и читать гайд.'),
          el('div', { className: 'login-actions' }, [
            el('a', { className: 'primary-button', href: '#/login' }, 'Войти'),
            el('a', { className: 'secondary-button', href: '#/guide' }, 'Открыть гайд')
          ])
        ])
      ])
    ]);
  }
  if (!draft.id) {
    draft.level = Math.max(0, ...manifest.map((item) => item.level)) + 1;
  }

  const focusedInputRef = {
    get current() {
      return appState.focusedInput;
    },
    set current(value) {
      appState.focusedInput = value;
    }
  };

  return el("main", { className: "screen builder-screen" }, [
    topBar(),
    el("section", { className: "builder-layout" }, [
      el("aside", { className: "builder-panel" }, [
        workflowPanel(),
        metaForm(manifest, () => {
          builderReport = null;
          saveState = { type: "idle", message: "Изменения еще не сохранены." };
          onRerender();
        }),
        rulesPicker(() => {
          builderReport = null;
          saveState = { type: "idle", message: "Изменения еще не сохранены." };
          normalizeStarterRules();
          onRerender();
        }),
        savePanel(onSaved, onRerender)
      ]),
      el("section", { className: "builder-workspace" }, [
        previewPanel(),
        proofEditor({
          exercise: draft,
          lines: draft.starter,
          report: builderReport,
          focusedInputRef,
          onDirty: () => {
            builderReport = null;
            saveState = { type: "idle", message: "Изменения еще не проверены." };
          },
          onStructureChange: () => {
            builderReport = null;
            saveState = { type: "idle", message: "Изменения еще не проверены." };
            onRerender();
          },
          onValidate: () => {
            builderReport = validateDraft();
            saveState = builderReport.solved
              ? { type: "ok", message: "Эталонное решение корректно. Можно сохранять задачу." }
              : { type: "error", message: "Эталонное решение пока не доказывает цель." };
            onRerender();
          },
          onLoadSample: () => {
            draft.starter = sampleStarter();
            builderReport = null;
            saveState = { type: "idle", message: "Добавлен шаблон строк. Заполните секвенции и ссылки." };
            onRerender();
          }
        })
      ])
    ])
  ]);
}

function topBar() {
  return el("header", { className: "topbar" }, [
    el("button", { className: "secondary-button", onClick: () => navigate("#/") }, "← Каталог"),
    el("div", { className: "topbar-title" }, [
      el("span", {}, "Редактор курса"),
      el("h1", {}, "Конструктор задач")
    ]),
    el("div", { className: "topbar-actions" }, [
      el("a", { className: "secondary-button", href: "#/guide" }, "Гайд"),
      el("a", { className: "secondary-button", href: "#/rules" }, "Правила")
    ])
  ]);
}

function workflowPanel() {
  return el("section", { className: "info-panel builder-help" }, [
    el("span", { className: "section-label" }, "Порядок работы"),
    el("ol", {}, [
      el("li", {}, "Заполните метаданные и цель задачи."),
      el("li", {}, "Выберите правила, которые разрешены студенту."),
      el("li", {}, "Введите эталонное доказательство в таблице."),
      el("li", {}, "Нажмите «Проверить» и исправьте ошибки."),
      el("li", {}, "Сохраните задачу только после успешной проверки.")
    ])
  ]);
}

function metaForm(manifest, rerender) {
  const topics = [...new Set(manifest.map((item) => item.topic))];
  const stages = [...new Set(manifest.map((item) => item.stage))];
  const difficulties = ["Простая", "Средняя", "Сложная", "Очень сложная"];

  return el("section", { className: "info-panel builder-form" }, [
    el("span", { className: "section-label" }, "Метаданные"),
    field("id", "id файла", "schema-custom", rerender, "text", "Латиница, цифры, дефис или подчеркивание. Например: schema-4."),
    field("title", "Название", "Схема 4", rerender, "text", "Короткое имя карточки в каталоге."),
    field("topic", "Тема", topics[topics.length - 1] || "Схемы доказательств", rerender, "text", "Группа задач для фильтра на главной странице."),
    field("stage", "Этап курса", stages[stages.length - 1] || "7. Схемы доказательств", rerender, "text", "Раздел курса, внутри которого появится задача."),
    selectField("difficulty", "Сложность", difficulties, rerender),
    field("level", "Уровень", "21", rerender, "number", "Число задает порядок задачи в каталоге."),
    field("source", "Источник", "Авторская задача", rerender, "text", "Откуда взята задача или зачем она добавлена."),
    textArea("description", "Описание", "Что должен научиться делать студент", rerender, "Подсказка на карточке и в задаче. Пишите простым учебным языком."),
    formulaField("target", "Цель", "|- p -> p", rerender, "Итоговая секвенция, которую должно доказать последнее корректное действие.")
  ]);
}

function rulesPicker(rerender) {
  const groups = groupBy(Object.entries(Core.RULES), ([id]) => ruleGroup(id));
  return el("section", { className: "info-panel builder-form" }, [
    el("span", { className: "section-label" }, "Правила"),
    ...Array.from(groups.entries()).map(([group, entries]) => {
      return el("div", { className: "rule-check-group" }, [
        el("strong", {}, group),
        ...entries.map(([id, rule]) => ruleCheck(id, rule, rerender))
      ]);
    })
  ]);
}

function savePanel(onSaved, rerender) {
  return el("section", { className: "info-panel" }, [
    el("span", { className: "section-label" }, "Сохранение"),
    el("p", {}, "Сохранение доступно только если эталонное доказательство полностью доказывает цель."),
    el("div", { className: `save-state ${saveState.type}` }, saveState.message),
    el("button", {
      className: "primary-button wide-button",
      onClick: async () => {
        try {
          const report = validateDraft();
          builderReport = report;
          if (!report.solved) {
            saveState = { type: "error", message: "Сначала добейтесь корректного эталонного решения." };
            rerender();
            return;
          }
          const payload = await saveExercise(serializedDraft());
          saveState = { type: "ok", message: `Сохранено: data/exercises/${payload.exercise.id}.json` };
          await onSaved(payload.exercise);
          navigate(`#/task/${payload.exercise.id}`);
        } catch (error) {
          saveState = { type: "error", message: error.message };
          rerender();
        }
      }
    }, "Сохранить в курс")
  ]);
}

function previewPanel() {
  return el("section", { className: "builder-preview" }, [
    el("div", {}, [
      el("span", { className: "section-label" }, "Предпросмотр"),
      el("h2", {}, draft.title || "Новая задача"),
      el("p", {}, draft.description || "Описание появится здесь.")
    ]),
    el("div", { className: "target-formula", html: mathHTML(draft.target || "|- A") })
  ]);
}

function field(key, label, placeholder, rerender, type = "text", hint = "") {
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    el("input", {
      type,
      value: draft[key],
      placeholder,
      onInput: (event) => {
        draft[key] = type === "number" ? Number(event.target.value) : event.target.value;
        saveState = { type: "idle", message: "Изменения еще не сохранены." };
      },
      onBlur: rerender
    }),
    hint ? el("small", {}, hint) : null
  ]);
}

function formulaField(key, label, placeholder, rerender, hint = "") {
  const preview = el("div", { className: "formula-preview", html: mathHTML(draft[key] || "|- A") });
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    el("input", {
      value: draft[key],
      placeholder,
      onInput: (event) => {
        const normalized = normalizeInputSymbols(event.target.value);
        event.target.value = normalized;
        draft[key] = normalized;
        preview.innerHTML = mathHTML(draft[key] || "|- A");
        saveState = { type: "idle", message: "Изменения еще не сохранены." };
      },
      onBlur: rerender
    }),
    hint ? el("small", {}, hint) : null,
    preview
  ]);
}

function textArea(key, label, placeholder, rerender, hint = "") {
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    el("textarea", {
      placeholder,
      onInput: (event) => {
        draft[key] = event.target.value;
        saveState = { type: "idle", message: "Изменения еще не сохранены." };
      },
      onBlur: rerender
    }, draft[key]),
    hint ? el("small", {}, hint) : null
  ]);
}

function selectField(key, label, options, rerender) {
  const select = el("select", {
    onChange: (event) => {
      draft[key] = event.target.value;
      rerender();
    }
  });
  Array.from(new Set([...options, draft[key]])).filter(Boolean).forEach((option) => {
    const node = el("option", { value: option }, option);
    if (option === draft[key]) node.selected = true;
    select.appendChild(node);
  });
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    select
  ]);
}

function ruleCheck(id, rule, rerender) {
  const input = el("input", {
    type: "checkbox",
    onChange: (event) => {
      if (event.target.checked && !draft.allowedRules.includes(id)) draft.allowedRules.push(id);
      if (!event.target.checked) draft.allowedRules = draft.allowedRules.filter((item) => item !== id);
      rerender();
    }
  });
  input.checked = draft.allowedRules.includes(id);

  return el("label", { className: "rule-check" }, [
    input,
    el("code", {}, rule.label),
    el("span", {}, rule.description)
  ]);
}

function ruleGroup(id) {
  if (id.includes("forall") || id.includes("exists")) return "Предикаты";
  if (id === "weak" || id === "cut") return "Структурные";
  if (id === "tnd" || id === "notNotE") return "Классические";
  return "Высказывания";
}

function normalizeStarterRules() {
  draft.starter.forEach((line) => {
    if (!draft.allowedRules.includes(line.rule)) {
      line.rule = draft.allowedRules[0] || "ax";
    }
  });
}

function validateDraft() {
  if (!draft.allowedRules.length) throw new Error("Выберите хотя бы одно правило.");
  return Core.validateProof(draft.starter, draft.target);
}

function serializedDraft() {
  return {
    ...draft,
    id: draft.id.trim(),
    title: draft.title.trim(),
    topic: draft.topic.trim(),
    stage: draft.stage.trim(),
    difficulty: draft.difficulty.trim(),
    source: draft.source.trim(),
    target: draft.target.trim(),
    description: draft.description.trim(),
    level: Number(draft.level),
    allowedRules: [...draft.allowedRules],
    starter: draft.starter.map((line) => ({ ...line }))
  };
}

function sampleStarter() {
  return [
    { sequent: "p ⊢ p", rule: "ax", refs: "" },
    { sequent: "⊢ p → p", rule: "impI", refs: "1" }
  ];
}
