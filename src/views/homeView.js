import { el, groupBy, plural } from "../utils/dom.js";
import { navigate } from "../router.js";
import { mathHTML } from "../components/mathRenderer.js";
import { getUser, logout } from "../services/auth.js";

export function homeView({ manifest, filters, onFilterChange }) {
  const topics = ["Все", ...new Set(manifest.map((item) => item.topic))];
  const difficulties = ["Все", ...new Set(manifest.map((item) => item.difficulty))];
  const visible = manifest.filter((item) => {
    return (filters.topic === "Все" || item.topic === filters.topic)
      && (filters.difficulty === "Все" || item.difficulty === filters.difficulty);
  });
  const stages = groupBy(visible, (item) => item.stage);

  return el("main", { className: "screen home-screen" }, [
    hero(manifest),
    el("section", { className: "catalog-toolbar" }, [
      filterGroup("Тема", topics, filters.topic, (topic) => onFilterChange({ topic })),
      filterGroup("Сложность", difficulties, filters.difficulty, (difficulty) => onFilterChange({ difficulty })),
      (function () {
        const user = getUser();
        const isAdmin = user && user.role === "admin";
        const links = [];
        links.push(el("a", { className: "text-link", href: "#/guide" }, "Гайд"));
        links.push(el("a", { className: "text-link", href: "#/rules" }, "Справочник правил"));
        if (!user) {
          links.push(el("a", { className: "text-link", href: "#/login" }, "Войти"));
        } else {
          links.push(el("span", { className: "account-name" }, user.username));
          links.push(el("button", { className: "secondary-button", onClick: () => { logout(); navigate('#/'); } }, "Выйти"));
        }
        if (isAdmin) {
          links.push(el("a", { className: "primary-button", href: "#/builder" }, "Создать задачу"));
        }
        return el("div", { className: "catalog-links" }, links);
      })()
    ]),
    el("section", { className: "course-catalog" },
      Array.from(stages.entries()).map(([stage, items]) => stageBlock(stage, items))
    )
  ]);
}

function hero(manifest) {
  return el("section", { className: "app-hero" }, [
    el("div", {}, [
      el("div", { className: "eyebrow" }, "Логический вывод в системах ИИ"),
      el("h1", {}, "Тренажер формальных доказательств"),
      el("p", {}, "Выберите задачу курса, постройте вывод по строкам и получите проверку каждого шага: секвенции, правила, ссылки и снятие гипотез.")
    ]),
    el("div", { className: "hero-stats" }, [
      stat(String(manifest.length), "задач"),
      stat(String(Math.max(...manifest.map((item) => item.level))), "уровней"),
      stat(String(new Set(manifest.map((item) => item.topic)).size), "тем")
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

function stageBlock(stage, items) {
  return el("section", { className: "stage-block" }, [
    el("div", { className: "stage-head" }, [
      el("div", {}, [
        el("span", { className: "section-label" }, stage),
        el("h2", {}, `${items.length} ${plural(items.length, "задача", "задачи", "задач")}`)
      ]),
      el("span", { className: "level-range" }, `уровни ${items[0].level}-${items[items.length - 1].level}`)
    ]),
    el("div", { className: "task-grid" }, items.map(taskCard))
  ]);
}

function taskCard(item) {
  return el("article", { className: "task-card" }, [
    el("div", { className: "task-card-head" }, [
      el("strong", {}, item.title),
      el("span", {}, `#${item.level}`)
    ]),
    el("div", { className: "task-card-formula", html: mathHTML(item.target) }),
    el("p", {}, item.description),
    el("div", { className: "task-card-foot" }, [
      el("span", {}, item.difficulty),
      el("button", { className: "primary-button", onClick: () => navigate(`#/task/${item.id}`) }, "Открыть")
    ])
  ]);
}
