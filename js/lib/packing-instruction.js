// PRD-08 / INV-01: show the planner's packing note alongside the allocated bundle quantities.
export function formatPackingInstruction(note, standard = "") {
  if (note?.trim()) return `Special: ${note.trim()}`;
  return standard ? `Standard: ${standard}` : "Standard";
}
