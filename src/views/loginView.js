import { el } from "../utils/dom.js";
import { login as doLogin, getUser, logout } from "../services/auth.js";
import { navigate } from "../router.js";

export function loginView({ onLogin } = {}) {
  const currentUser = getUser();
  const usernameInput = el("input", { placeholder: "admin" });
  const passwordInput = el("input", { type: "password", placeholder: "Пароль администратора" });
  const message = el("div", { className: "info" }, "");

  const form = el("div", { className: "login-panel" }, [
    el("h2", {}, "Вход администратора"),
    el("p", {}, "Регистрация отключена: задачи создаются только из аккаунта администратора."),
    currentUser ? el("div", { className: "save-state ok" }, `Сейчас выполнен вход: ${currentUser.username}`) : null,
    el("label", {}, [el("span", {}, "Логин"), usernameInput]),
    el("label", {}, [el("span", {}, "Пароль"), passwordInput]),
    el("div", { className: "login-actions" }, [
      el("button", { className: "primary-button", onClick: async () => {
        try {
          const payload = await doLogin(usernameInput.value, passwordInput.value);
          message.textContent = `Вход успешен: ${payload.username}`;
          navigate('#/');
          if (onLogin) onLogin();
        } catch (e) {
          message.textContent = e.message;
        }
      } }, "Войти"),
      currentUser ? el("button", { className: "secondary-button", onClick: () => { logout(); message.textContent = "Вы вышли из аккаунта."; if (onLogin) onLogin(); } }, "Выйти") : null
    ])
  ]);

  return el("main", { className: "screen login-screen" }, [
    el("header", { className: "topbar" }, [
      el("button", { className: "secondary-button", onClick: () => navigate("#/") }, "← Каталог"),
      el("div", { className: "topbar-title" }, [el("span", {}, "Аккаунт"), el("h1", {}, "Вход")])
    ]),
    el("section", { className: "login-container" }, [form, message])
  ]);
}
