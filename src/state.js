export const appState = {
  manifest: [],
  exerciseCache: new Map(),
  linesByExercise: {},
  reportsByExercise: {},
  // If loading manifest fails, store the error here for UI feedback
  manifestError: null,
  focusedInput: null,
  filters: {
    topic: "Все",
    difficulty: "Все"
  }
};

export function currentLines(exercise) {
  if (!appState.linesByExercise[exercise.id]) {
    appState.linesByExercise[exercise.id] = [
      { sequent: "", rule: exercise.allowedRules[0] || "ax", refs: "" }
    ];
  }
  return appState.linesByExercise[exercise.id];
}

export function setCurrentLines(exercise, lines) {
  appState.linesByExercise[exercise.id] = lines;
  clearReport(exercise.id);
}

export function currentReport(exerciseId) {
  return appState.reportsByExercise[exerciseId] || null;
}

export function setReport(exerciseId, report) {
  appState.reportsByExercise[exerciseId] = report;
}

export function clearReport(exerciseId) {
  delete appState.reportsByExercise[exerciseId];
}
