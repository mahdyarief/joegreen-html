import { projects as rows } from "../mock/projects.js";
import { delay } from "./_util.js";

export const projects = {
  listMine: (user) => delay(rows.filter((p) => user?.projectIds?.includes(p.id))),
};
