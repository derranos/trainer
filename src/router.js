export function parseRoute() {
  const hash = window.location.hash || "#/";
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);

  if (parts[0] === "task" && parts[1]) {
    return { name: "task", id: parts[1] };
  }
  if (parts[0] === "login") {
    return { name: "login" };
  }
  if (parts[0] === "rules") {
    return { name: "rules" };
  }
  if (parts[0] === "guide") {
    return { name: "guide" };
  }
  if (parts[0] === "builder") {
    const mode = ["new", "edit", "copy"].includes(parts[1]) ? parts[1] : "new";
    return { name: "builder", mode, id: parts[2] || null };
  }
  return { name: "home" };
}

export function navigate(path) {
  window.location.hash = path;
}
