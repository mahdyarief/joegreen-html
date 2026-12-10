// Search and filters of the guided-journey list (js/pages/journeys.js). Pure: tested in scripts/journeys-check.mjs.
// Every search word must occur in the chapter: number, titles, persona, role, app, goal or any step text
// READY has guided steps. PLANNED includes chapters with no staging example.
export function filterChapters(list, { search = "", journey = "", app = "", status = "" } = {}) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return list
    .map((j) => ({ ...j, chapters: j.chapters.filter((c) => {
      const text = [`journey ${j.no}`, j.title, c.no, c.title, c.persona, c.role, c.app, c.goal, c.phase, ...(c.steps ?? []).map((s) => s.text)].join(" ").toLowerCase();
      return (!journey || String(j.no) === journey)
        && (!app || c.app.toLowerCase().includes(app.toLowerCase()))
        && (!status || (status === "READY") === Boolean(c.steps?.length))
        && words.every((w) => text.includes(w));
    }) }))
    .filter((j) => j.chapters.length);
}
