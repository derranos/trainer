import { loadExercise, loadManifest } from "./services/exerciseLoader.js";
import { parseRoute } from "./router.js";
import { appState } from "./state.js";
import { clear } from "./utils/dom.js";
import { homeView } from "./views/homeView.js";
import { builderView } from "./views/builderView.js";
import { rulesView } from "./views/rulesView.js";
import { taskView } from "./views/taskView.js";
import { loginView } from "./views/loginView.js";
import { guideView } from "./views/guideView.js";

const root = document.getElementById("app");

async function boot() {
  try {
    // Start with an empty manifest so the app can render quickly.
    appState.manifest = [];
    appState.manifestError = null;
    window.addEventListener("hashchange", render);
    window.addEventListener("logic-auth-change", render);
    await render();

    // Load manifest in background and re-render when ready (non-blocking)
    (async () => {
      try {
        const manifest = await loadManifest();
        appState.manifest = manifest;
        appState.manifestError = null;
        render();
      } catch (err) {
        appState.manifest = [];
        appState.manifestError = err;
        console.error("Failed to load manifest:", err);
        render();
      }
    })();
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

  if (route.name === "login") {
    root.appendChild(loginView({ onLogin: render }));
    return;
  }

  if (route.name === "builder") {
    let sourceExercise = null;
    let sourceError = null;
    if (route.id) {
      if (!appState.manifest.length && !appState.manifestError) {
        root.appendChild(builderView({
          manifest: appState.manifest,
          mode: route.mode,
          sourceId: route.id,
          sourceExercise: null,
          sourceLoading: true,
          onSaved: async (exercise) => {
            appState.exerciseCache.set(exercise.id, exercise);
            appState.manifest = await loadManifest();
            await render();
          },
          onRerender: render
        }));
        return;
      }
      try {
        sourceExercise = appState.exerciseCache.get(route.id) || await loadExercise(route.id, appState.manifest);
        appState.exerciseCache.set(route.id, sourceExercise);
      } catch (error) {
        sourceError = error;
      }
    }
    root.appendChild(builderView({
      manifest: appState.manifest,
      mode: route.mode,
      sourceId: route.id,
      sourceExercise,
      sourceError,
      onSaved: async (exercise) => {
        appState.exerciseCache.set(exercise.id, exercise);
        appState.manifest = await loadManifest();
        await render();
      },
      onRerender: render
    }));
    return;
  }

  if (route.name === "guide") {
    root.appendChild(guideView());
    return;
  }

  if (route.name === "task") {
    root.appendChild(await renderTaskRoute(route.id));
    return;
  }

  // Render home view. If manifest failed to load, show a non-fatal banner
  const hv = homeView({
    manifest: appState.manifest,
    filters: appState.filters,
    onFilterChange: (next) => {
      appState.filters = { ...appState.filters, ...next };
      render();
    }
  });

  if (appState.manifestError) {
    const banner = document.createRange().createContextualFragment(`
      <div class="manifest-error">
        <div class="error-panel">
          <p>Не удалось загрузить каталог задач: ${escapeHtml(String(appState.manifestError.message || appState.manifestError))}</p>
          <button id="retry-manifest" class="primary-button">Повторить загрузку</button>
        </div>
      </div>
    `);
    root.appendChild(banner);
    root.appendChild(hv);
    const btn = document.getElementById('retry-manifest');
    if (btn) btn.addEventListener('click', async () => {
      try {
        appState.manifest = await loadManifest();
        appState.manifestError = null;
      } catch (e) {
        appState.manifestError = e;
      }
      render();
    });
  } else {
    root.appendChild(hv);
  }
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
