// WA feedback #3 (2026-12-19) browser acceptance: ORD-05 names, ORD-10 postal code, MD-12 product image, MD-13 lane capacity 0.
// Needs the mock Web server on port 5599. Set JG_WA3_SCREENSHOT_DIR to keep screenshots.
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const OUT = process.env.JG_WA3_SCREENSHOT_DIR;
const tour = name => `[data-tour="${name}"]`;
const page = await launch({ width: 1440, height: 900 });
const shot = async (name, selector) => {
  if (!OUT) return;
  if (selector) await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: "center" })`);
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 400)));
  await page.screenshot(`${OUT}/${name}.png`, { fullPage: false });
};
const noBrokenNumbers = async () => assert.doesNotMatch(await page.evaluate(() => document.querySelector("main").innerHTML), /NaN|Infinity/);
const loginAs = (role, projectId) => page.evaluate(`(async () => {
  const { api } = await import("/js/api.js"), { auth } = await import("/js/auth.js"), { resetLayout } = await import("/js/router.js");
  auth.save(await api.auth.demoUser((await api.auth.roles()).find(row => row.name === ${JSON.stringify(role)}).id), ${projectId});
  resetLayout();
})()`);
const call = expression => page.evaluate(`(async () => { const { api } = await import("/js/api.js"); return ${expression}; })()`);
const image = (color, type = "image/png") => page.evaluate(`(() => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1200, height: 800 }), context = canvas.getContext("2d");
  context.fillStyle = ${JSON.stringify(color)}; context.fillRect(0, 0, 1200, 800);
  return canvas.toDataURL(${JSON.stringify(type)}).split(",")[1];
})()`);

const heading = title => page.waitFor(`[...document.querySelectorAll("main form .card h2")].some(node => node.textContent.trim() === ${JSON.stringify(title)})`);

async function reviewWithBlankPostalCode() {
  await page.waitForSelector("#make-order");
  await page.click("[data-address]");
  await page.waitForSelector("dialog[open] #postalCode");
  assert.equal(await page.evaluate(() => document.querySelector("dialog[open] #postalCode").required), false);
  for (const id of ["shippingAddress", "shippingName"]) {
    assert.equal(await page.evaluate(`document.querySelector("dialog[open] #${id}").required`), true, `${id} stays required`);
  }
  await page.fill("dialog[open] #shippingAddress", "New bare site");
  await page.fill("dialog[open] #shippingName", "Site contact");
  await page.fill("dialog[open] #postalCode", "");
}
async function submitReview() {
  await page.click('dialog[open] form [type="submit"]');
  await page.waitFor('!document.querySelector("dialog[open]")');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("main dt")].find(node => node.textContent === "POSTAL CODE").nextElementSibling.textContent), "-");
  if (await page.exists("#ack-underload")) await page.check("#ack-underload");
  await page.waitForSelector("#make-order:enabled");
  await page.click("#make-order");
  await page.waitFor(`document.querySelector("dialog[open] [data-proceed]") || location.hash.startsWith("#/projects/order-history")`);
  if (await page.exists("dialog[open] [data-proceed]")) await page.click("dialog[open] [data-proceed]");
  await page.waitFor(`/^#\\/projects\\/order-history(\\?|$)/.test(location.hash)`);
}

async function orderChecks() {
  await page.goto("/journeys");
  const sample = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { delivery, deliveryExample, startDelivery } = await import("/js/tour/order-to-delivery-setup.js");
    const user = await api.auth.demoUser((await api.auth.roles()).find(row => row.name === "Customer Creator").id);
    await startDelivery({ api, user });
    return { projectId: deliveryExample.projectId, truckId: deliveryExample.truckId, productId: deliveryExample.productId, date: delivery.date };
  });
  const product = await call(`api.products.get(${JSON.stringify(sample.productId)})`);
  // A project without a postal code starts blank, although its customer has one (owner decision 2026-12-19).
  await call(`api.projects.update(${sample.projectId}, { postalCode: "" })`);
  const bare = await call(`(({ postalCode, Customer }) => ({ project: postalCode, customer: Customer.postalCode }))(await api.projects.get(${sample.projectId}))`);
  assert.equal(bare.project, null);
  assert.match(bare.customer, /^\d{6}$/);
  await loginAs("Customer Creator", sample.projectId);
  await page.goto("/projects/create-order");
  await page.waitForSelector(tour("order-load-count"));
  await page.check(tour(`order-truck-${sample.truckId}`));
  await page.fill(tour("order-delivery-date"), sample.date);
  await page.fill(tour("order-customer-po"), "WA3-NO-POSTAL");
  await page.fill(tour("order-load-count"), 3);
  const cards = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[name=orderCreationMode]")].map(input => [input.value, input.closest("label").innerText.replace(/\s+/g, " ")])));
  assert.match(cards.COMBINE, /^Individual loads .*1 order · 3 loads$/);
  assert.match(cards.REPEAT, /^Bulk Order .*every load in one order.*1 order · 3 loads$/);
  assert.match(cards.SPLIT, /^Duplicate Order .*Creates 3 orders.*3 orders · 1 load each$/);
  await page.check(tour("order-mode-REPEAT"));
  await shot("order-type", tour("order-mode-REPEAT"));
  await page.click(tour("order-information-next"));
  await page.waitForSelector("#catalog-search");
  await page.fill("#catalog-search", product.code);
  await page.waitForSelector(tour(`order-add-panel-${sample.productId}`));
  await page.click(tour(`order-add-panel-${sample.productId}`));
  await page.waitForSelector(tour("order-panel-length"));
  await page.fill(tour("order-panel-length"), product.minLengthMm);
  await page.click(tour("order-information-next"));
  await heading("Select Accessories");
  await page.click(tour("order-information-next"));
  await page.waitForSelector("#make-order");
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("main dt")].find(node => node.textContent === "POSTAL CODE").nextElementSibling.textContent), "-", "blank project postal code is not filled from the customer");
  await shot("create-order-blank-postal", "[data-address]");
  await page.click("[data-address]");
  await page.waitForSelector("dialog[open] #postalCode");
  assert.equal(await page.evaluate(() => document.querySelector("dialog[open] #postalCode").value), "");
  await page.click("dialog[open] [data-cancel]");
  await page.waitFor('!document.querySelector("dialog[open]")');
  await reviewWithBlankPostalCode();
  await shot("edit-shipping-address");
  await submitReview();
  const find = () => call(`(await api.orders.list({ projectId: ${sample.projectId}, search: "WA3-NO-POSTAL", pageSize: 100 })).data.map(({ id, postalCode, truckCount, shippingAddress }) => ({ id, postalCode, truckCount, shippingAddress }))`);
  const [created, ...others] = await find();
  assert.equal(others.length, 0, "Bulk Order creates one order");
  assert.deepEqual([created.truckCount, created.postalCode, created.shippingAddress], [3, null, "New bare site"]);
  await page.goto(`/projects/order-history/${created.id}`);
  await page.waitFor(`document.querySelector("main")?.innerText.includes("POSTAL CODE")`);
  assert.match(await page.text("main"), /POSTAL CODE\s+-/);

  await page.goto(`/projects/order-history/${created.id}/edit`);
  await page.waitForSelector(`${tour("order-information-next")}:enabled`);
  for (const title of ["Select Panel Type", "Select Accessories"]) {
    await page.click(tour("order-information-next"));
    await heading(title);
  }
  await page.click(tour("order-information-next"));
  await reviewWithBlankPostalCode();
  await page.fill("dialog[open] #shippingAddress", "New bare site, gate 2");
  await submitReview();
  const [edited] = await find();
  assert.deepEqual([edited.postalCode, edited.shippingAddress], [null, "New bare site, gate 2"]);
  console.log("PASS ORD-05 names and ORD-10: create and edit an order without a postal code");
}

async function productChecks() {
  await loginAs("Admin", "null");
  const { id, code } = await call(`(await api.products.list({ status: "PUBLISHED", category: "PANEL", pageSize: 1 })).data[0]`);
  const edit = `/master-data/product/${id}/edit`, input = "[data-upload-input]", saved = () => call(`(await api.products.get(${JSON.stringify(id)})).ImageUpload`);
  const open = async path => { await page.goto(path); await page.waitForSelector("[data-image-preview] > *"); };
  const save = async () => { await page.click(tour("product-save")); await page.waitFor(`/^#\\/master-data\\/product(\\?|$)/.test(location.hash)`); await page.waitForSelector(`${tour(`product-edit-${code}`)}`); };
  // A reload flushes the pending save (pagehide), so the image can only come from the saved state.
  const reload = async () => { await page.reload(); await page.waitForSelector("main"); };
  const thumbnail = `tr:has(${tour(`product-edit-${code}`)}) [data-zoom] img`;
  const loaded = selector => page.waitFor(`document.querySelector(${JSON.stringify(selector)})?.naturalWidth > 0`);

  await open(edit);
  const enabled = await page.evaluate(() => [...document.querySelectorAll("main form input:enabled, main form select:enabled, main form textarea:enabled")].map(node => node.name || node.id));
  assert.deepEqual(enabled.sort(), ["imageUpload", "imageUpload-file", "status"]);
  await page.setFiles(input, { name: "panel.png", mime: "image/png", base64: await image("teal") });
  await loaded("[data-image-preview] img");
  await shot("edit-product", "[data-image-preview]");
  await save();
  await reload();
  await page.waitForSelector(thumbnail);
  await loaded(thumbnail);
  const first = await saved();
  assert.equal(first.originalName, "panel.png");
  assert.match(first.url, /^data:image\/jpeg/);

  await open(`/master-data/product/${id}`);
  await loaded("[data-image-preview] img");
  await shot("product-detail", "[data-image-preview]");
  await open(edit);
  await save();
  assert.deepEqual(await saved(), first, "saving without a change keeps the image");
  await open(edit);
  await page.setFiles(input, { name: "replacement.jpg", mime: "image/jpeg", base64: await image("orange", "image/jpeg") });
  await save();
  await reload();
  const second = await saved();
  assert.equal(second.originalName, "replacement.jpg");
  assert.notEqual(second.url, first.url);
  await open(edit);
  await page.click("[data-upload-remove]");
  await page.setFiles(input, { name: "notes.gif", mime: "image/gif", base64: "R0lGODlh" });
  assert.equal(await page.value("[name=imageUpload]"), "", "only PNG and JPEG are accepted");
  await save();
  await reload();
  assert.equal(await saved(), null);
  await page.waitForSelector(tour(`product-edit-${code}`));
  assert.equal(await page.exists(thumbnail), false);
  console.log("PASS MD-12: add, keep, replace and remove a BC product image across page reloads");
}

async function yardChecks() {
  await loginAs("Admin", "null");
  const { id, lanes, yardCapacityMeters: total } = await call(`(await api.yards.get((await api.yards.list({ pageSize: 100 })).records.find(row => row.code === "M2").id))`);
  const path = `/master-data/yard-configuration/${id}`, first = `[data-capacity="${lanes[0].BcResourceId}"]`;
  await page.goto(`${path}/edit`);
  await page.waitForSelector(first);
  for (const [value, valid] of [["", false], [-1, false], [0.0001, false], [0, true]]) {
    await page.fill(first, value);
    assert.equal(await page.evaluate(`document.querySelector(${JSON.stringify(first)}).getAttribute("aria-invalid")`), String(!valid), `capacity "${value}"`);
    assert.equal(await page.disabled("#save"), !valid, `Save with capacity "${value}"`);
  }
  assert.match(await page.text("#totals"), new RegExp(`Valid Lane Capacities: ${lanes.length} of ${lanes.length}`));
  await shot("yard-configuration", first);
  await page.click("#save");
  await page.waitFor(`/^#\\/master-data\\/yard-configuration(\\?|$)/.test(location.hash)`);
  await page.reload();
  const saved = await call(`(await api.yards.get(${JSON.stringify(id)}))`);
  assert.deepEqual([saved.lanes[0].capacityMeters, saved.lanes[0].laneStatus, saved.yardCapacityMeters], [0, "CONFIGURED", total - lanes[0].capacityMeters]);
  await page.goto(path);
  await page.waitForSelector("#lanes tbody tr");
  assert.match(await page.text("#lanes tbody tr"), /Configured\s+0$/);
  assert.doesNotMatch(await page.text("main dl"), /Needs Configuration/);

  const slot = { date: "2099-06-01", shift: "DAY" };
  await page.goto(`/inventories/production-plan-report?view=table&yard=${id}&productionDueDate=${slot.date}&shift=${slot.shift}`);
  await page.waitForSelector("[data-lane-detail]");
  assert.match(await page.evaluate(() => document.querySelector("[data-lane-detail]").closest("tr").innerText.replace(/\s+/g, " ")), /No capacity .*0 \/ 0 0 /);
  await noBrokenNumbers();

  await page.goto("/inventories/production-planning/add");
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", slot.date);
  await page.select("#planning-shift", slot.shift);
  await page.waitForSelector(`#yard option[value="${id}"]`);
  await page.select("#yard", id);
  await page.click("#add-product");
  await page.waitForSelector('dialog[open] select[name="product"] option:nth-child(2)');
  await page.select('dialog[open] select[name="product"]', await page.evaluate(() => [...document.querySelector('dialog[open] select[name="product"]').options].find(option => option.value).value));
  await page.fill('dialog[open] input[name="length"]', 3000);
  await page.fill('dialog[open] input[name="qty"]', 2);
  await page.waitForSelector("dialog[open] [data-add]:enabled");
  await page.click("dialog[open] [data-add]");
  await page.waitFor('!document.querySelector("dialog[open]")');
  await page.click("#next");
  await page.waitForSelector("#auto-bundle");
  await page.click("#auto-bundle");
  await page.waitForSelector("#next:enabled");
  await page.click("#next");
  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`);
  await page.click(tour("planning-select-lanes"));
  const laneInput = lane => `dialog[open] [data-pending-lane="${lane.BcResourceId}"]`;
  await page.waitForSelector(laneInput(lanes[0]));
  assert.equal(await page.disabled(laneInput(lanes[0])), true, "the 0 m lane cannot be selected");
  assert.match(await page.evaluate(`document.querySelector(${JSON.stringify(laneInput(lanes[0]))}).closest("label").innerText`), /Capacity 0 m\s+No capacity/);
  assert.equal(await page.disabled(laneInput(lanes[1])), false);
  await shot("auto-lane-zero-capacity");
  await page.check(laneInput(lanes[1]));
  await page.click("dialog[open] [data-apply]");
  await page.waitFor('!document.querySelector("dialog[open]")');
  await page.click("#auto-lane");
  await page.waitForSelector("[data-allocation-lane]");
  assert.equal(await page.exists(`[data-allocation-lane="${lanes[0].BcResourceId}"]`), false);
  await noBrokenNumbers();
  console.log("PASS MD-13: lane capacity 0 is saved, counted, reported and unavailable in Auto Lane");
}

try {
  await orderChecks();
  await productChecks();
  await yardChecks();
  assert.deepEqual(page.errors, []);
} finally {
  await page.close();
}
