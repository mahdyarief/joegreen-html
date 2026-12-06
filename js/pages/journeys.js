// Prototype entry: guided journeys or free use. Plan: docs/plan/guided-journey/README.md.
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { journeys } from "../tour/journeys.js";
import { scenarioUrl } from "../tour/tour.js";

const chapter = (c) => html`<li class="flex items-center gap-4 py-3">
  <span class="w-8 shrink-0 text-sm tabular-nums text-muted-foreground">${c.no}</span>
  <div class="min-w-0 flex-1"><p class="font-medium">${c.title}</p><p class="text-sm text-muted-foreground">${c.persona} · ${c.role} · ${c.app}</p>
    ${c.goal ? html`<p class="text-sm text-muted-foreground">${c.goal}</p>` : ""}</div>
  ${c.steps?.length
    ? html`<a class="btn" data-variant="outline" data-size="sm" href="${scenarioUrl(c.id)}">${icon("play", 'class="size-4"')}Start</a>`
    : html`<button type="button" class="btn" data-variant="outline" data-size="sm" disabled title="Guided steps are not built yet">${icon("play", 'class="size-4"')}Start</button>`}
</li>`;

export default function JourneysPage(el) {
  document.title = "Guided journeys | JOE Green";
  el.innerHTML = html`<div class="flex flex-col gap-8 py-6">
    <div class="flex flex-col gap-2"><h1 class="text-3xl font-extrabold">JOE Green prototype</h1>
      <p class="text-muted-foreground">Follow a business flow step by step, or explore on your own.</p></div>
    <section class="card gap-3 p-4" aria-labelledby="free-use"><h2 id="free-use" class="font-bold">Free use</h2>
      <div class="grid grid-cols-2 gap-2"><a href="#/auth/login" class="btn" data-variant="outline">${icon("layout", 'class="size-4"')}Web</a><a href="mobile/" class="btn" data-variant="outline">${icon("qr", 'class="size-4"')}Mobile scanner</a></div></section>
    ${journeys.map((j) => html`<section aria-labelledby="journey-${j.no}"><h2 id="journey-${j.no}" class="text-lg font-bold">Journey ${j.no} · ${j.title}</h2>
      <p class="text-sm text-muted-foreground">${j.goal}</p><ol class="divide-y">${j.chapters.map(chapter)}</ol></section>`)}
  </div>`;
}
