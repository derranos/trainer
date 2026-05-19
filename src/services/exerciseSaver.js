export async function saveExercise(exercise) {
  const headers = { "Content-Type": "application/json" };
  try {
    const token = typeof window !== "undefined" ? window.localStorage.getItem("logic_auth_token") : null;
    if (token) headers["Authorization"] = `Bearer ${token}`;
  } catch (_) {}

  const response = await fetch("/api/exercises", {
    method: "POST",
    headers,
    body: JSON.stringify(exercise)
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) {
    throw new Error(payload.error || "Не удалось сохранить задачу.");
  }
  return payload;
}
