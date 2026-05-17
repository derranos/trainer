import { el } from "../utils/dom.js";
import { navigate } from "../router.js";

const Core = window.LogicCore;

export function rulesView() {
  return el("main", { className: "screen rules-screen" }, [
    el("header", { className: "topbar" }, [
      el("button", { className: "secondary-button", onClick: () => navigate("#/") }, "← Каталог"),
      el("div", { className: "topbar-title" }, [
        el("span", {}, "Справочник"),
        el("h1", {}, "Правила вывода")
      ]),
      el("a", { className: "secondary-button", href: "#/builder" }, "Конструктор")
    ]),
    el("section", { className: "rules-grid" }, Object.entries(Core.RULES).map(([id, rule]) => {
      return el("article", { className: "rule-card" }, [
        el("code", {}, rule.label),
        el("h2", {}, id),
        el("p", {}, rule.description),
        el("span", {}, `${rule.arity} ссылок`)
      ]);
    }))
  ]);
}
