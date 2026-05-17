import { loadExercise, loadManifest } from "./services/exerciseLoader.js";
import { parseRoute } from "./router.js";
import { appState } from "./state.js";
import { clear } from "./utils/dom.js";
import { homeView } from "./views/homeView.js";
import { builderView } from "./views/builderView.js";
import { rulesView } from "./views/rulesView.js";
import { taskView } from "./views/taskView.js";

const root = document.getElementById("app");

async function boot() {
  try {
    appState.manifest = await loadManifest();
    window.addEventListener("hashchange", render);
    await render();
  } catch (error) {
    renderFatal(error);
  }
}

async function render() {
  clear(root);
  const route = parseRoute();

  if (route.name === "rules") {
    root.appendChild(rulesView());
    return;
  }

  if (route.name === "builder") {
    root.appendChild(builderView({
      manifest: appState.manifest,
      onSaved: async (exercise) => {
        appState.exerciseCache.set(exercise.id, exercise);
        appState.manifest = await loadManifest();
        await render();
      },
      onRerender: render
    }));
    return;
  }

  if (route.name === "task") {
    root.appendChild(await renderTaskRoute(route.id));
    return;
  }

  root.appendChild(homeView({
    manifest: appState.manifest,
    filters: appState.filters,
    onFilterChange: (next) => {
      appState.filters = { ...appState.filters, ...next };
      render();
    }
  }));
}

async function renderTaskRoute(id) {
  if (!appState.exerciseCache.has(id)) {
    appState.exerciseCache.set(id, await loadExercise(id, appState.manifest));
  }
  const exercise = appState.exerciseCache.get(id);
  return taskView({ exercise, onRerender: render });
}

function renderFatal(error) {
  clear(root);
  root.appendChild(document.createRange().createContextualFragment(`
    <main class="screen error-screen">
      <section class="error-panel">
        <h1>Не удалось запустить тренажер</h1>
        <p>${escapeHtml(error.message)}</p>
        <p>Приложение читает задачи из JSON-файлов, поэтому его нужно открывать через локальный сервер, а не напрямую через file://.</p>
        <code>python3 -m http.server 8000</code>
      </section>
    </main>
  `));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

boot();
