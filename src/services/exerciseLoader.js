const BASE = "data/exercises/";

export async function loadManifest() {
  const response = await fetch(`${BASE}manifest.json`);
  if (!response.ok) throw new Error("Не удалось загрузить manifest.json с задачами.");
  const manifest = await response.json();
  return manifest.exercises.slice().sort((a, b) => a.level - b.level);
}

export async function loadExercise(id, manifest) {
  const meta = manifest.find((exercise) => exercise.id === id);
  if (!meta) throw new Error(`Задача ${id} не найдена в manifest.json.`);

  const response = await fetch(`${BASE}${meta.path}`);
  if (!response.ok) throw new Error(`Не удалось загрузить задачу ${id}.`);
  return response.json();
}
