import { proofEditor } from "../components/proofEditor.js";
import { mathHTML, normalizeInputSymbols } from "../components/mathRenderer.js";
import { navigate } from "../router.js";
import { saveExercise } from "../services/exerciseSaver.js";
import { appState } from "../state.js";
import { el, groupBy } from "../utils/dom.js";
import { getUser } from "../services/auth.js";

const Core = window.LogicCore;

const STEPS = [
  { id: "goal", title: "Цель", caption: "Что студент доказывает" },
  { id: "meta", title: "Описание", caption: "Каталог и сложность" },
  { id: "rules", title: "Правила", caption: "Доступный инструментарий" },
  { id: "proof", title: "Эталон", caption: "Проверенное решение" },
  { id: "publish", title: "Публикация", caption: "Финальная проверка" }
];

const RULE_PRESETS = [
  {
    id: "minimal",
    title: "Минимальная",
    description: "Импликация, конъюнкция, дизъюнкция, отрицание без классических правил.",
    rules: ["ax", "impI", "impE", "andI", "andE1", "andE2", "orI1", "orI2", "orE", "notI", "notE", "botE"]
  },
  {
    id: "intuition",
    title: "Интуиционистская",
    description: "Минимальная логика плюс структурные правила.",
    rules: ["ax", "impI", "impE", "andI", "andE1", "andE2", "orI1", "orI2", "orE", "notI", "notE", "botE", "weak", "cut"]
  },
  {
    id: "classic",
    title: "Классическая",
    description: "Добавляет TND и снятие двойного отрицания.",
    rules: ["ax", "impI", "impE", "andI", "andE1", "andE2", "orI1", "orI2", "orE", "notI", "notE", "botE", "weak", "cut", "tnd", "notNotE"]
  },
  {
    id: "predicates",
    title: "Предикаты",
    description: "Кванторы и базовые правила для отношений.",
    rules: ["ax", "impI", "impE", "andI", "andE1", "andE2", "orI1", "orI2", "orE", "notI", "notE", "botE", "forallE", "forallI", "existsI", "existsE"]
  }
];

const builderSession = {
  key: "",
  mode: "new",
  step: 0,
  draft: null,
  report: null,
  saveState: { type: "idle", message: "Заполните шаги мастера и проверьте эталон." }
};

export function builderView({
  manifest,
  mode = "new",
  sourceId = null,
  sourceExercise = null,
  sourceLoading = false,
  sourceError = null,
  onSaved,
  onRerender
}) {
  const user = getUser();
  if (!user || user.role !== "admin") return lockedView();
  if (sourceLoading) return loadingView();
  if (sourceError) return sourceErrorView(sourceId, sourceError);

  const normalizedMode = mode || "new";
  const key = `${normalizedMode}:${sourceId || "new"}:${sourceExercise?.id || ""}`;
  if (builderSession.key !== key) {
    builderSession.key = key;
    builderSession.mode = normalizedMode;
    builderSession.step = 0;
    builderSession.draft = makeDraft(manifest, normalizedMode, sourceExercise);
    builderSession.report = null;
    builderSession.saveState = { type: "idle", message: "Мастер проведет задачу от идеи до публикации." };
  }

  const draft = builderSession.draft;
  const focusedInputRef = {
    get current() {
      return appState.focusedInput;
    },
    set current(value) {
      appState.focusedInput = value;
    }
  };

  return el("main", { className: "screen builder-screen" }, [
    topBar(normalizedMode),
    el("section", { className: "builder-hero" }, [
      el("div", {}, [
        el("span", { className: "section-label" }, modeTitle(normalizedMode)),
        el("h1", {}, draft.title || "Новая задача"),
        el("p", {}, draft.learningGoal || draft.description || "Сформулируйте учебную цель, затем соберите проверенное эталонное доказательство.")
      ]),
      goalCard(draft)
    ]),
    stepper(onRerender),
    el("section", { className: "builder-shell" }, [
      el("aside", { className: "builder-side" }, [
        progressCard(draft),
        previewCard(draft),
        modeActions(draft, normalizedMode)
      ]),
      el("section", { className: "builder-stage" }, [
        currentStepView({ draft, manifest, focusedInputRef, onSaved, onRerender })
      ])
    ])
  ]);
}

function lockedView() {
  return el("main", { className: "screen builder-screen" }, [
    el("header", { className: "topbar" }, [
      el("button", { className: "secondary-button", onClick: () => navigate("#/") }, "← Каталог"),
      el("div", { className: "topbar-title" }, [el("span", {}, "Редактор курса"), el("h1", {}, "Нужен вход")])
    ]),
    el("section", { className: "login-container" }, [
      el("div", { className: "login-panel" }, [
        el("h2", {}, "Войдите как администратор"),
        el("p", {}, "Создание и редактирование задач доступно только администратору. Решать задачи можно без входа."),
        el("div", { className: "login-actions" }, [
          el("a", { className: "primary-button", href: "#/login" }, "Войти"),
          el("a", { className: "secondary-button", href: "#/guide" }, "Открыть гайд")
        ])
      ])
    ])
  ]);
}

function loadingView() {
  return el("main", { className: "screen builder-screen" }, [
    topBar("edit"),
    el("section", { className: "empty-state" }, [
      el("h2", {}, "Загружаю задачу"),
      el("p", {}, "Секунду: мастер поднимает данные из каталога.")
    ])
  ]);
}

function sourceErrorView(sourceId, error) {
  return el("main", { className: "screen builder-screen" }, [
    topBar("edit"),
    el("section", { className: "empty-state" }, [
      el("h2", {}, "Не удалось открыть задачу"),
      el("p", {}, `Задача ${sourceId || ""} не найдена или не загрузилась: ${error.message}`),
      el("a", { className: "primary-button", href: "#/builder/new" }, "Создать новую")
    ])
  ]);
}

function topBar(mode) {
  return el("header", { className: "topbar" }, [
    el("button", { className: "secondary-button", onClick: () => navigate("#/") }, "← Каталог"),
    el("div", { className: "topbar-title" }, [
      el("span", {}, "Мастер задач"),
      el("h1", {}, modeTitle(mode))
    ]),
    el("div", { className: "topbar-actions" }, [
      el("a", { className: "secondary-button", href: "#/builder/new" }, "Новая"),
      el("a", { className: "secondary-button", href: "#/guide" }, "Гайд"),
      el("a", { className: "secondary-button", href: "#/rules" }, "Правила")
    ])
  ]);
}

function modeTitle(mode) {
  if (mode === "edit") return "Редактирование задачи";
  if (mode === "copy") return "Копия из шаблона";
  return "Новая задача";
}

function makeDraft(manifest, mode, source) {
  const nextLevel = Math.max(0, ...manifest.map((item) => Number(item.level) || 0)) + 1;
  const base = source ? cloneExercise(source) : {
    id: "",
    title: "",
    topic: manifest.at(-1)?.topic || "Схемы доказательств",
    stage: manifest.at(-1)?.stage || "7. Схемы доказательств",
    difficulty: "Средняя",
    level: nextLevel,
    source: "Авторская задача",
    target: "|- p -> p",
    description: "",
    learningGoal: "",
    tags: [],
    hints: [],
    authorNotes: "",
    allowedRules: RULE_PRESETS[0].rules.slice(),
    starter: [{ sequent: "p |- p", rule: "ax", refs: "" }, { sequent: "|- p -> p", rule: "impI", refs: "1" }]
  };

  if (mode === "copy" && source) {
    base.id = uniqueCopyId(source.id, manifest);
    base.title = `${source.title} — копия`;
    base.level = nextLevel;
    base.source = `Копия задачи ${source.id}`;
  }

  return {
    ...base,
    learningGoal: base.learningGoal || "",
    tags: Array.isArray(base.tags) ? base.tags : [],
    hints: Array.isArray(base.hints) ? base.hints : [],
    authorNotes: base.authorNotes || "",
    allowedRules: Array.isArray(base.allowedRules) && base.allowedRules.length ? base.allowedRules : RULE_PRESETS[0].rules.slice(),
    starter: Array.isArray(base.starter) && base.starter.length
      ? base.starter.map((line) => ({ sequent: line.sequent || "", rule: line.rule || "ax", refs: line.refs || "" }))
      : [{ sequent: "", rule: "ax", refs: "" }]
  };
}

function cloneExercise(exercise) {
  return JSON.parse(JSON.stringify(exercise));
}

function uniqueCopyId(id, manifest) {
  const existing = new Set(manifest.map((item) => item.id));
  let candidate = `${id}-copy`;
  let index = 2;
  while (existing.has(candidate)) {
    candidate = `${id}-copy-${index}`;
    index += 1;
  }
  return candidate;
}

function stepper(rerender) {
  return el("nav", { className: "builder-stepper" }, STEPS.map((step, index) => {
    const state = index === builderSession.step ? "active" : index < builderSession.step ? "done" : "idle";
    return el("button", {
      className: `step-tab ${state}`,
      onClick: () => {
        builderSession.step = index;
        rerender();
      }
    }, [
      el("strong", {}, String(index + 1)),
      el("span", {}, step.title),
      el("small", {}, step.caption)
    ]);
  }));
}

function currentStepView(ctx) {
  const step = STEPS[builderSession.step]?.id || "goal";
  if (step === "goal") return goalStep(ctx.draft, ctx.onRerender);
  if (step === "meta") return metaStep(ctx.draft, ctx.manifest, ctx.onRerender);
  if (step === "rules") return rulesStep(ctx.draft, ctx.onRerender);
  if (step === "proof") return proofStep(ctx);
  return publishStep(ctx);
}

function goalStep(draft, rerender) {
  return stepPanel("Цель и смысл", "Сначала объясните, что именно студент тренирует. Это сразу делает задачу понятнее.", [
    field(draft, "target", "Цель доказательства", "|- p -> p", rerender, {
      formula: true,
      hint: "Последняя корректная строка эталона должна совпасть с этой секвенцией."
    }),
    textArea(draft, "learningGoal", "Учебная цель", "Научиться снимать гипотезу правилом I→", rerender, "Одно предложение: какой навык тренирует задача."),
    textArea(draft, "description", "Короткое описание", "Докажите тождественную импликацию через предположение p.", rerender, "Это увидит студент на карточке и в задаче."),
    listField(draft, "hints", "Мягкие подсказки", "Если цель имеет вид A → B, попробуйте предположить A.", rerender, "По одной подсказке на строку. Они не раскрывают полное решение.")
  ], rerender);
}

function metaStep(draft, manifest, rerender) {
  const topics = [...new Set(manifest.map((item) => item.topic))];
  const stages = [...new Set(manifest.map((item) => item.stage))];
  return stepPanel("Описание в каталоге", "Эти поля помогают найти задачу и понять ее сложность еще до открытия.", [
    field(draft, "id", "id файла", "schema-4", rerender, { hint: "Латиница, цифры, дефис или подчеркивание." }),
    field(draft, "title", "Название", "Схема 4", rerender),
    comboField(draft, "topic", "Тема", topics, rerender),
    comboField(draft, "stage", "Раздел курса", stages, rerender),
    selectField(draft, "difficulty", "Сложность", ["Простая", "Средняя", "Сложная", "Очень сложная"], rerender),
    field(draft, "level", "Уровень", "21", rerender, { type: "number", hint: "Число задает порядок в каталоге." }),
    field(draft, "source", "Источник", "Авторская задача", rerender),
    tagField(draft, rerender),
    textArea(draft, "authorNotes", "Заметки автора", "Что важно помнить при редактировании этой задачи.", rerender, "Видно только в файле задачи, студенту не показывается.")
  ], rerender);
}

function rulesStep(draft, rerender) {
  const groups = groupBy(Object.entries(Core.RULES), ([id]) => ruleGroup(id));
  return stepPanel("Разрешенные правила", "Выберите ровно тот набор правил, которым студенту можно пользоваться.", [
    el("div", { className: "preset-grid" }, RULE_PRESETS.map((preset) => el("button", {
      className: `preset-card ${sameRuleSet(draft.allowedRules, preset.rules) ? "active" : ""}`,
      onClick: () => {
        draft.allowedRules = preset.rules.slice();
        normalizeStarterRules(draft);
        markDirty("Выбран пресет правил. Проверьте эталон еще раз.");
        rerender();
      }
    }, [
      el("strong", {}, preset.title),
      el("span", {}, preset.description),
      el("small", {}, `${preset.rules.length} правил`)
    ]))),
    ...Array.from(groups.entries()).map(([group, entries]) => el("section", { className: "rule-picker-group" }, [
      el("h3", {}, group),
      el("div", { className: "rule-chip-grid" }, entries.map(([id, rule]) => ruleToggle(draft, id, rule, rerender)))
    ]))
  ], rerender);
}

function proofStep({ draft, focusedInputRef, onRerender }) {
  return stepPanel("Эталонное доказательство", "Соберите решение, которое доказывает цель. Мастер сохранит задачу только после успешной проверки.", [
    proofEditor({
      exercise: draft,
      lines: draft.starter,
      report: builderSession.report,
      focusedInputRef,
      context: "builder",
      onDirty: () => {
        builderSession.report = null;
        markDirty("Эталон изменен и пока не проверен.");
      },
      onStructureChange: () => {
        builderSession.report = null;
        markDirty("Структура эталона изменилась. Проверьте доказательство.");
        onRerender();
      },
      onValidate: () => {
        validateProofForDraft(draft);
        onRerender();
      },
      onLoadSample: () => {
        draft.starter = sampleStarter(draft);
        builderSession.report = null;
        markDirty("Добавлен стартовый шаблон. Заполните строки под свою цель.");
        onRerender();
      }
    })
  ], onRerender);
}

function publishStep({ draft, onSaved, onRerender }) {
  const issues = draftIssues(draft);
  const proofOk = builderSession.report?.solved;
  return stepPanel("Публикация", "Финальный экран показывает, готова ли задача попасть в каталог.", [
    el("div", { className: `save-state ${issues.length || !proofOk ? "idle" : "ok"}` }, issues.length
      ? `Нужно исправить: ${issues.join(", ")}.`
      : proofOk
        ? "Все готово: поля заполнены, эталон доказывает цель."
        : "Поля заполнены. Осталось проверить эталонное доказательство."),
    previewCard(draft),
    el("div", { className: `save-state ${builderSession.saveState.type}` }, builderSession.saveState.message),
    el("div", { className: "sticky-actions" }, [
      el("button", { className: "secondary-button", onClick: () => { validateProofForDraft(draft); onRerender(); } }, "Проверить эталон"),
      el("button", {
        className: "primary-button",
        onClick: async () => {
          await publishDraft(draft, issues, onSaved, onRerender);
        }
      }, builderSession.mode === "edit" ? "Сохранить изменения" : "Опубликовать задачу")
    ])
  ], onRerender);
}

function stepPanel(title, subtitle, children, rerender) {
  return el("article", { className: "wizard-panel" }, [
    el("div", { className: "wizard-head" }, [
      el("div", {}, [
        el("span", { className: "section-label" }, "Шаг"),
        el("h2", {}, title),
        el("p", {}, subtitle)
      ]),
      el("div", { className: "wizard-nav" }, [
        el("button", {
          className: "secondary-button",
          disabled: builderSession.step === 0,
          onClick: () => {
            builderSession.step = Math.max(0, builderSession.step - 1);
            rerender();
          }
        }, "Назад"),
        el("button", {
          className: "primary-button",
          disabled: builderSession.step === STEPS.length - 1,
          onClick: () => {
            builderSession.step = Math.min(STEPS.length - 1, builderSession.step + 1);
            rerender();
          }
        }, "Дальше")
      ])
    ]),
    el("div", { className: "wizard-content" }, children)
  ]);
}

function field(draft, key, label, placeholder, rerender, options = {}) {
  const preview = options.formula ? el("div", { className: "formula-preview", html: mathHTML(draft[key] || "|- A") }) : null;
  const input = el("input", {
    type: options.type || "text",
    value: draft[key],
    placeholder,
    onInput: (event) => {
      const value = options.formula ? normalizeInputSymbols(event.target.value) : event.target.value;
      if (options.formula) event.target.value = value;
      draft[key] = options.type === "number" ? Number(value) : value;
      if (preview) preview.innerHTML = mathHTML(draft[key] || "|- A");
      markDirty("Изменения пока не проверены.");
    },
    onBlur: () => {
      rerender();
    }
  });
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    input,
    options.hint ? el("small", {}, options.hint) : null,
    preview
  ]);
}

function comboField(draft, key, label, options, rerender) {
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    el("input", {
      value: draft[key],
      list: `${key}-options`,
      onInput: (event) => {
        draft[key] = event.target.value;
        markDirty("Описание изменено.");
      },
      onBlur: () => {
        rerender();
      }
    }),
    el("datalist", { id: `${key}-options` }, options.map((option) => el("option", { value: option }))),
    el("small", {}, "Можно выбрать существующее значение или ввести новое.")
  ]);
}

function selectField(draft, key, label, options, rerender) {
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    el("select", {
      onChange: (event) => {
        draft[key] = event.target.value;
        markDirty("Сложность изменена.");
        rerender();
      }
    }, options.map((option) => {
      const node = el("option", { value: option }, option);
      if (option === draft[key]) node.selected = true;
      return node;
    }))
  ]);
}

function textArea(draft, key, label, placeholder, rerender, hint = "") {
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    el("textarea", {
      placeholder,
      onInput: (event) => {
        draft[key] = event.target.value;
        markDirty("Текст изменен.");
      },
      onBlur: () => {
        rerender();
      }
    }, draft[key] || ""),
    hint ? el("small", {}, hint) : null
  ]);
}

function listField(draft, key, label, placeholder, rerender, hint = "") {
  return el("label", { className: "form-field" }, [
    el("span", {}, label),
    el("textarea", {
      placeholder,
      onInput: (event) => {
        draft[key] = event.target.value.split(/\n+/).map((item) => item.trim()).filter(Boolean);
        markDirty("Подсказки изменены.");
      },
      onBlur: () => {
        rerender();
      }
    }, (draft[key] || []).join("\n")),
    hint ? el("small", {}, hint) : null
  ]);
}

function tagField(draft, rerender) {
  return el("label", { className: "form-field" }, [
    el("span", {}, "Теги"),
    el("input", {
      value: (draft.tags || []).join(", "),
      placeholder: "импликация, базовая, кванторы",
      onInput: (event) => {
        draft.tags = event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean);
        markDirty("Теги изменены.");
      },
      onBlur: () => {
        rerender();
      }
    }),
    el("small", {}, "Через запятую. Теги помогают быстрее понять тип задачи.")
  ]);
}

function ruleToggle(draft, id, rule, rerender) {
  const active = draft.allowedRules.includes(id);
  return el("button", {
    className: `rule-toggle ${active ? "active" : ""}`,
    onClick: () => {
      if (active) draft.allowedRules = draft.allowedRules.filter((item) => item !== id);
      else draft.allowedRules.push(id);
      normalizeStarterRules(draft);
      markDirty("Набор правил изменен. Проверьте эталон.");
      rerender();
    }
  }, [
    el("code", {}, rule.label),
    el("span", {}, rule.description)
  ]);
}

function progressCard(draft) {
  const issues = draftIssues(draft);
  const proofState = builderSession.report
    ? builderSession.report.solved ? "Эталон доказан" : "Эталон пока не доказывает цель"
    : "Эталон не проверен";
  return el("section", { className: "info-panel progress-card" }, [
    el("span", { className: "section-label" }, "Готовность"),
    el("strong", {}, issues.length ? `${Math.max(0, 5 - issues.length)} из 5` : "5 из 5"),
    el("p", {}, issues.length ? `Не хватает: ${issues.join(", ")}.` : "Все обязательные поля заполнены."),
    el("div", { className: "fact-list" }, [
      el("span", {}, `${draft.allowedRules.length} правил`),
      el("span", {}, `${draft.starter.length} строк эталона`),
      el("span", {}, proofState)
    ])
  ]);
}

function previewCard(draft) {
  return el("section", { className: "info-panel preview-card" }, [
    el("span", { className: "section-label" }, "Предпросмотр"),
    el("h2", {}, draft.title || "Без названия"),
    el("div", { className: "target-formula", html: mathHTML(draft.target || "|- A") }),
    el("p", {}, draft.description || "Описание появится здесь."),
    draft.learningGoal ? el("div", { className: "hint-box" }, draft.learningGoal) : null,
    draft.tags?.length ? el("div", { className: "tag-row" }, draft.tags.map((tag) => el("span", {}, tag))) : null
  ]);
}

function goalCard(draft) {
  return el("div", { className: "goal-summary" }, [
    el("span", {}, "Цель"),
    el("div", { html: mathHTML(draft.target || "|- A") })
  ]);
}

function modeActions(draft, mode) {
  if (!draft.id) return null;
  return el("section", { className: "info-panel" }, [
    el("span", { className: "section-label" }, "Быстрые действия"),
    el("div", { className: "stacked-actions" }, [
      mode !== "edit" ? el("a", { className: "secondary-button", href: `#/builder/edit/${draft.id}` }, "Редактировать эту задачу") : null,
      el("a", { className: "secondary-button", href: `#/builder/copy/${draft.id}` }, "Копировать как шаблон")
    ])
  ]);
}

function validateProofForDraft(draft) {
  try {
    builderSession.report = Core.validateProof(draft.starter, draft.target);
    builderSession.saveState = builderSession.report.solved
      ? { type: "ok", message: "Эталон корректен: задачу можно публиковать." }
      : { type: "error", message: "Эталон пока не доказывает цель. Исправьте строки с ошибками." };
  } catch (error) {
    builderSession.report = null;
    builderSession.saveState = { type: "error", message: error.message };
  }
}

async function publishDraft(draft, issues, onSaved, rerender) {
  if (issues.length) {
    builderSession.saveState = { type: "error", message: `Заполните обязательные поля: ${issues.join(", ")}.` };
    rerender();
    return;
  }
  validateProofForDraft(draft);
  if (!builderSession.report?.solved) {
    rerender();
    return;
  }
  try {
    const payload = await saveExercise(serializeDraft(draft));
    builderSession.saveState = { type: "ok", message: `Сохранено: ${payload.exercise.id}.` };
    await onSaved(payload.exercise);
    navigate(`#/task/${payload.exercise.id}`);
  } catch (error) {
    builderSession.saveState = { type: "error", message: error.message };
    rerender();
  }
}

function serializeDraft(draft) {
  return {
    ...draft,
    id: draft.id.trim(),
    title: draft.title.trim(),
    topic: draft.topic.trim(),
    stage: draft.stage.trim(),
    difficulty: draft.difficulty.trim(),
    level: Number(draft.level),
    source: draft.source.trim(),
    target: draft.target.trim(),
    description: draft.description.trim(),
    learningGoal: String(draft.learningGoal || "").trim(),
    tags: (draft.tags || []).map((tag) => String(tag).trim()).filter(Boolean),
    hints: (draft.hints || []).map((hint) => String(hint).trim()).filter(Boolean),
    authorNotes: String(draft.authorNotes || "").trim(),
    allowedRules: draft.allowedRules.slice(),
    starter: draft.starter.map((line) => ({ sequent: line.sequent, rule: line.rule, refs: line.refs }))
  };
}

function draftIssues(draft) {
  const labels = [];
  if (!String(draft.id || "").trim()) labels.push("id");
  if (!/^[a-z0-9_-]+$/.test(String(draft.id || "").trim())) labels.push("корректный id");
  if (!String(draft.title || "").trim()) labels.push("название");
  if (!String(draft.topic || "").trim()) labels.push("тема");
  if (!String(draft.stage || "").trim()) labels.push("раздел");
  if (!String(draft.target || "").trim()) labels.push("цель");
  if (!String(draft.description || "").trim()) labels.push("описание");
  if (!Array.isArray(draft.allowedRules) || !draft.allowedRules.length) labels.push("правила");
  return Array.from(new Set(labels));
}

function markDirty(message) {
  builderSession.report = null;
  builderSession.saveState = { type: "idle", message };
}

function normalizeStarterRules(draft) {
  draft.starter.forEach((line) => {
    if (!draft.allowedRules.includes(line.rule)) line.rule = draft.allowedRules[0] || "ax";
  });
}

function sameRuleSet(left, right) {
  const a = [...left].sort().join("|");
  const b = [...right].sort().join("|");
  return a === b;
}

function ruleGroup(id) {
  if (id.includes("forall") || id.includes("exists")) return "Предикаты";
  if (id === "weak" || id === "cut") return "Структурные";
  if (id === "tnd" || id === "notNotE") return "Классические";
  return "Высказывания";
}

function sampleStarter(draft) {
  if (String(draft.target || "").includes("p -> p")) {
    return [
      { sequent: "p ⊢ p", rule: "ax", refs: "" },
      { sequent: "⊢ p → p", rule: "impI", refs: "1" }
    ];
  }
  return [{ sequent: "", rule: draft.allowedRules[0] || "ax", refs: "" }];
}
