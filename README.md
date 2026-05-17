# Тренажер логического вывода

Учебное веб-приложение по курсу «Логический вывод в системах искусственного интеллекта».

## Запуск

Приложение загружает задачи из отдельных JSON-файлов, поэтому его нужно открывать через локальный сервер:

```bash
cd trainer
node server.mjs
```

Затем открыть:

```text
http://127.0.0.1:8000/
```

## Структура

```text
trainer/
  data/exercises/
    manifest.json
    lmin-6-1.json
    ...
  src/
    components/
      mathRenderer.js
      proofEditor.js
    services/
      exerciseLoader.js
    utils/
      dom.js
    views/
      homeView.js
      taskView.js
      rulesView.js
    core.js
    main.js
    router.js
    state.js
    styles.css
```

Каждая задача хранится отдельно в `data/exercises/<id>.json`. Порядок, уровень сложности и путь к файлу описаны в `data/exercises/manifest.json`.

## Что есть

- главный экран с каталогом задач;
- отдельный экран решения задачи;
- отдельный справочник правил;
- конструктор задач с сохранением в `data/exercises/<id>.json` и автоматическим обновлением `manifest.json`;
- встроенный math/LaTeX-рендерер без внешних CDN;
- ввод формул в обычной и LaTeX-нотации с немедленной заменой `\forall`, `\vdash`, `\to` и т.п. на математические символы;
- учебная схема вывода: посылки, черта правила, заключение и подсказка следующего действия;
- proof checker для естественного вывода;
- задачи курса с ростом сложности от `Lmin` до предикатов и отношений.
- дополнительные задачи раздела «Схемы доказательств», похожие на задания с прямоугольниками из материалов.

## Нотация

- `|-` или `\vdash`;
- `->`, `→`, `\to`, `\rightarrow`;
- `~p`, `¬p`, `\neg p`;
- `p ^ q`, `p ∧ q`, `p \land q`;
- `p v q`, `p ∨ q`, `p \lor q`;
- `bot`, `⊥`, `\bot`;
- `forall x.A`, `∀x.A`, `\forall x.A`;
- `exists x.A`, `∃x.A`, `\exists x.A`.

## Проверка

```bash
node trainer/tests/core.test.js
node --check trainer/src/core.js
node --check trainer/src/main.js
```

Тесты проверяют ядро и все эталонные решения из JSON-задач.
