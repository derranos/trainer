import { el, groupBy, plural } from "../utils/dom.js";
import { navigate } from "../router.js";
import { mathHTML } from "../components/mathRenderer.js";
import { getUser, logout } from "../services/auth.js";

const ALL = "Все";

export function homeView({ manifest, filters, onFilterChange }) {
  const user = getUser();
  const isAdmin = user && user.role === "admin";
  const activeTopic = filters.topic || ALL;
  const activeDifficulty = filters.difficulty || ALL;
  const topics = [ALL, ...new Set(manifest.map((item) => item.topic))];
  const difficulties = [ALL, ...new Set(manifest.map((item) => item.difficulty))];
  const visible = manifest.filter((item) => {
    return (activeTopic === ALL || item.topic === activeTopic)
      && (activeDifficulty === ALL || item.difficulty === activeDifficulty);
  });
  const stages = groupBy(visible, (item) => item.stage);

  return el("main", { className: "screen home-screen" }, [
    hero(manifest, isAdmin),
    toolbar({
      topics,
      difficulties,
      activeTopic,
      activeDifficulty,
      onFilterChange,
      user,
      isAdmin
    }),
    !manifest.length
      ? loadingCatalog()
      : visible.length
        ? el("section", { className: "course-catalog" }, Array.from(stages.entries()).map(([stage, items]) => stageBlock(stage, items, isAdmin)))
        : emptyCatalog(onFilterChange)
  ]);
}

function hero(manifest, isAdmin) {
  return el("section", { className: "app-hero product-hero" }, [
    el("div", {}, [
      el("div", { className: "eyebrow" }, "Тренажер формальных доказательств"),
      el("h1", {}, "Решайте доказательства по шагам"),
      el("p", {}, "Выберите задачу, стройте вывод строка за строкой и сразу видьте, где именно правило применено верно, а где нужна правка."),
      el("div", { className: "hero-actions" }, [
        manifest.length ? el("button", { className: "primary-button", onClick: () => scrollToCatalog() }, "К задачам") : null,
        el("a", { className: "secondary-button", href: "#/guide" }, "Как это работает"),
        isAdmin ? el("a", { className: "secondary-button", href: "#/builder/new" }, "Новая задача") : null
      ])
    ]),
    el("div", { className: "hero-stats" }, [
      stat(String(manifest.length), "задач"),
      stat(String(manifest.length ? Math.max(...manifest.map((item) => item.level)) : 0), "уровней"),
      stat(String(new Set(manifest.map((item) => item.topic)).size), "тем")
    ])
  ]);
}

function toolbar({ topics, difficulties, activeTopic, activeDifficulty, onFilterChange, user, isAdmin }) {
  return el("section", { className: "catalog-toolbar", id: "catalog" }, [
    filterGroup("Тема", topics, activeTopic, (topic) => onFilterChange({ topic })),
    filterGroup("Сложность", difficulties, activeDifficulty, (difficulty) => onFilterChange({ difficulty })),
    el("div", { className: "catalog-links" }, [
      el("a", { className: "text-link", href: "#/guide" }, "Гайд"),
      el("a", { className: "text-link", href: "#/rules" }, "Правила"),
      isAdmin ? el("a", { className: "primary-button", href: "#/builder/new" }, "Новая задача") : null,
      user ? [
        el("span", { className: "account-name" }, user.username),
        el("button", { className: "secondary-button", onClick: () => { logout(); navigate("#/"); } }, "Выйти")
      ] : el("a", { className: "text-link", href: "#/login" }, "Войти")
    ])
  ]);
}

function stat(value, label) {
  return el("div", { className: "hero-stat" }, [
    el("strong", {}, value),
    el("span", {}, label)
  ]);
}

function filterGroup(label, values, active, onSelect) {
  return el("div", { className: "filter-group" }, [
    el("span", {}, label),
    el("div", { className: "filter-row" }, values.map((value) => {
      return el("button", {
        className: `chip ${value === active ? "active" : ""}`,
        onClick: () => onSelect(value)
      }, value);
    }))
  ]);
}

function stageBlock(stage, items, isAdmin) {
  return el("section", { className: "stage-block" }, [
    el("div", { className: "stage-head" }, [
      el("div", {}, [
        el("span", { className: "section-label" }, stage),
        el("h2", {}, `${items.length} ${plural(items.length, "задача", "задачи", "задач")}`)
      ]),
      el("span", { className: "level-range" }, `уровни ${items[0].level}-${items[items.length - 1].level}`)
    ]),
    el("div", { className: "task-grid" }, items.map((item) => taskCard(item, isAdmin)))
  ]);
}

function taskCard(item, isAdmin) {
  return el("article", { className: "task-card" }, [
    el("div", { className: "task-card-head" }, [
      el("strong", {}, item.title),
      el("span", {}, `#${item.level}`)
    ]),
    el("div", { className: "task-card-formula", html: mathHTML(item.target) }),
    item.learningGoal ? el("p", { className: "task-card-goal" }, item.learningGoal) : null,
    el("p", {}, item.description),
    item.tags?.length ? el("div", { className: "tag-row" }, item.tags.map((tag) => el("span", {}, tag))) : null,
    el("div", { className: "task-card-foot" }, [
      el("span", {}, item.difficulty),
      el("button", { className: "primary-button", onClick: () => navigate(`#/task/${item.id}`) }, "Решать")
    ]),
    isAdmin ? el("div", { className: "admin-card-actions" }, [
      el("a", { className: "secondary-button", href: `#/builder/edit/${item.id}` }, "Редактировать"),
      el("a", { className: "secondary-button", href: `#/builder/copy/${item.id}` }, "Копировать")
    ]) : null
  ]);
}

function loadingCatalog() {
  return el("section", { className: "empty-state" }, [
    el("h2", {}, "Загружаю каталог"),
    el("p", {}, "Задачи скоро появятся здесь. Если загрузка зависла, проверьте manifest.json.")
  ]);
}

function emptyCatalog(onFilterChange) {
  return el("section", { className: "empty-state" }, [
    el("h2", {}, "По этим фильтрам задач нет"),
    el("p", {}, "Сбросьте тему и сложность, чтобы снова увидеть весь курс."),
    el("button", { className: "primary-button", onClick: () => onFilterChange({ topic: ALL, difficulty: ALL }) }, "Сбросить фильтры")
  ]);
}

function scrollToCatalog() {
  document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
