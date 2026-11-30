import { html } from "../../lib/dom.js";
import { input, filters } from "./inventory-ui.js";
export const renderMovementFilter = query => filters(html`${input(query,"search","Movement or reference code")}${input(query,"createdAt","Select date","date")}`);
