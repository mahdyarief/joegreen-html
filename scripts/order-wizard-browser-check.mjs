// ORD-04, ORD-06 and ORD-08. Run against the mock Web server on port 5599.
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const page = await launch({ width: 1440, height: 900 });
const tour = name => `[data-tour="${name}"]`;
const next = () => page.click(tour("order-information-next"));
const back = () => page.click("main form [data-back]");
const length = tour("order-panel-length");
const highlights = "[data-load-highlight]";
const oldTitles = /List of Panel|Chosen of Panel|List of Accessories|Choose Accessories/;

async function assertInvalidFocus(selector) {
  await next();
  await page.waitFor(`(() => {
    const field = document.activeElement;
    const { top, bottom } = field.getBoundingClientRect();
    return field.matches(${JSON.stringify(selector)}) && top >= 0 && bottom <= innerHeight;
  })()`);
}

async function assertFieldErrorCleared(selector) {
  await page.waitFor(`(() => {
    const control = document.querySelector(${JSON.stringify(selector)});
    const field = control?.closest(".field");
    return field && control.getAttribute("aria-invalid") !== "true" &&
      !field.hasAttribute("data-invalid") && !field.querySelector('[role="alert"]:not([hidden])');
  })()`);
}

async function assertSelection(title, emptyText) {
  await page.waitFor(`[...document.querySelectorAll("main form .card h2")].some(heading => heading.textContent.trim() === ${JSON.stringify(title)})`);
  const headings = await page.evaluate(() => [...document.querySelectorAll("main form .card h2")].map(heading => heading.textContent.trim()));
  assert.deepEqual(headings, [title, "Input Order"]);
  assert.match(await page.text("#chosen"), new RegExp(emptyText));
  assert.doesNotMatch(await page.text("main"), oldTitles);
}

async function assertHighlights(expected) {
  await page.waitFor(`[...document.querySelectorAll(${JSON.stringify(highlights)})].length === ${expected.length}`);
  const values = await page.evaluate(() => {
    const reference = document.createElement("span");
    reference.className = "text-destructive bg-destructive/10";
    document.body.append(reference);
    const color = getComputedStyle(reference).color;
    const background = getComputedStyle(reference).backgroundColor;
    reference.remove();
    return [...document.querySelectorAll("[data-load-highlight]")].map(node => {
      const style = getComputedStyle(node);
      return {
        text: node.textContent.trim(),
        highlighted: style.color === color && style.backgroundColor === background &&
          style.backgroundColor !== "rgba(0, 0, 0, 0)" && Number(style.fontWeight) >= 700,
      };
    });
  });
  assert.equal(values.length, expected.length);
  for (const [index, text] of expected.entries()) {
    assert.match(values[index].text, text);
    assert.equal(values[index].highlighted, true, values[index].text);
  }
}

async function assertNotice() {
  const value = await page.evaluate(() => {
    const notice = [...document.querySelectorAll('main [role="note"]')].find(node => node.textContent.includes("You are ordering"));
    if (!notice) return null;
    const count = notice.querySelector("strong");
    const style = getComputedStyle(count);
    return { text: count.textContent.trim(), highlighted: Number(style.fontWeight) >= 700 &&
      getComputedStyle(notice).backgroundColor !== "rgba(0, 0, 0, 0)" };
  });
  assert.deepEqual(value, { text: "3 loads", highlighted: true });
}

async function addPanel(product) {
  await page.fill("#catalog-search", product.code);
  const add = tour(`order-add-panel-${product.id}`);
  await page.waitForSelector(add);
  await page.click(add);
  await page.waitForSelector(length);
}

async function verifyLength(product) {
  const { minLengthMm: min, maxLengthMm: max, lengthStepMm: step } = product;
  for (const [invalid, message] of [
    [min - 1, `Length must be between ${min} and ${max} mm`],
    [max + step, `Length must be between ${min} and ${max} mm`],
    [min + 1, `Length must increase by ${step} mm from ${min} mm`],
  ]) {
    await page.fill(length, invalid);
    await assertInvalidFocus(length);
    assert.match(await page.text("#chosen"), new RegExp(message));
    assert.equal(Number(await page.value(length)), invalid);
  }
  await page.fill(length, min);
  await assertFieldErrorCleared(length);
  await page.click('#chosen [data-step-length="1"]');
  assert.equal(Number(await page.value(length)), min + step);
  await page.fill(length, max);
  await next();
}

async function selectAdminProject(sample) {
  for (const [type, id, search] of [
    ["customer", sample.customerId, sample.customerName], ["project", sample.projectId, sample.projectCode],
  ]) {
    const picker = `[data-search-select="order-${type}"]`;
    await page.waitForSelector(`#order-${type}:enabled`);
    await page.waitForSelector(`${tour("order-information-next")}:enabled`);
    await assertInvalidFocus(`#order-${type}`);
    await page.click(`#order-${type}`);
    await page.fill(`${picker} [data-search]`, search);
    const option = `${picker} [data-option="${id}"]`;
    await page.waitForSelector(option);
    await page.click(option);
    await assertFieldErrorCleared(`#order-${type}`);
  }
  await page.waitForSelector(`${tour("order-information-next")}:enabled`);
}

try {
  await page.goto("/journeys");
  const sample = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { delivery, deliveryExample, setupDelivery, startDelivery } = await import("/js/tour/order-to-delivery-setup.js");
    const role = (await api.auth.roles()).find(row => row.name === "Customer Creator");
    const user = await api.auth.demoUser(role.id);
    await startDelivery({ api, user });
    await setupDelivery("created")({ api, user });
    const project = await api.projects.get(deliveryExample.projectId);
    const products = (await api.orders.availableProducts({ projectId: project.id, category: "PANEL", pageSize: 100 })).data;
    return {
      projectId: project.id, projectCode: project.code, customerId: project.Customer.id, customerName: project.Customer.company,
      orderId: delivery.orderId, date: delivery.date, truckId: deliveryExample.truckId,
      panel: products.find(product => product.id === deliveryExample.productId),
      secondPanel: products.find(product => product.maxLengthMm !== products.find(row => row.id === deliveryExample.productId).maxLengthMm),
    };
  });

  for (const [role, createPath, editPath] of [
    ["Customer Creator", "/projects/create-order", `/projects/order-history/${sample.orderId}/edit`],
    ["Admin", "/orders/create-order", `/orders/order-list-and-tracking/${sample.orderId}/edit`],
  ]) {
    await page.evaluate(`(async () => {
      const { api } = await import("/js/api.js");
      const { auth } = await import("/js/auth.js");
      const { resetLayout } = await import("/js/router.js");
      const role = (await api.auth.roles()).find(row => row.name === ${JSON.stringify(role)});
      auth.save(await api.auth.demoUser(role.id), ${role === "Admin" ? "null" : sample.projectId});
      resetLayout();
    })()`);
    await page.goto(createPath);
    await page.waitForSelector(tour("order-load-count"));
    assert.equal(await page.text("h1"), "Create Order");
    if (role === "Admin") await selectAdminProject(sample);
    await page.check(tour(`order-truck-${sample.truckId}`));
    await assertInvalidFocus(tour("order-delivery-date"));
    await page.fill(tour("order-delivery-date"), sample.date);
    await assertInvalidFocus(tour("order-customer-po"));
    await page.fill(tour("order-customer-po"), sample.projectCode);
    await assertFieldErrorCleared(tour("order-customer-po"));
    assert.equal(await page.count(highlights), 0);
    await page.fill(tour("order-load-count"), 3);
    await assertNotice();
    await assertHighlights([/1 order · 3 loads/, /1 order · 3 loads/, /3 orders · 1 load each/]);
    if (role === "Admin") await page.check(tour("order-mode-SPLIT"));
    await next();

    await assertSelection("Select Panel Type", "Select Panel Type First");
    const product = role === "Admin" ? sample.secondPanel : sample.panel;
    await addPanel(product);
    await verifyLength(product);
    await assertSelection("Select Accessories", "Select Accessories First");
    await next();
    await page.waitForSelector("#make-order");
    assert.doesNotMatch(await page.text("main"), oldTitles);
    if (role === "Admin") {
      await assertHighlights([/3 separate orders, 1 load each/, /3 loads × .+ KG per load/]);
    } else {
      await assertHighlights([/1 order, 3 loads/, /3 loads · .+ KG average per load/]);
      for (let step = 0; step < 3; step++) await back();
      await page.check(tour("order-mode-REPEAT"));
      await next();
      await next();
      await next();
      await page.waitForSelector("#make-order");
      await assertHighlights([/1 order, 3 loads with identical items/, /3 loads × .+ KG per load/]);
    }
    await assertNotice();
    if (process.env.JG_ORDER_SCREENSHOT && role === "Customer Creator") {
      await page.evaluate(() => [...document.querySelectorAll("main [data-load-highlight]")].at(-1).scrollIntoView({ block: "center" }));
      await page.screenshot(process.env.JG_ORDER_SCREENSHOT, { fullPage: false });
    }
    await page.fill("[data-review-loads]", 1);
    assert.equal(await page.count(highlights), 0);
    assert.match(await page.text("main"), /1 order, 1 load/);

    await page.goto(editPath);
    await page.waitForSelector(`${tour("order-information-next")}:enabled`);
    assert.equal(await page.text("h1"), "Edit Order");
    await page.fill(tour("order-load-count"), 3);
    await next();
    await page.waitForSelector(length);
    while (await page.exists("#chosen [data-remove]")) await page.click("#chosen [data-remove]");
    await assertSelection("Select Panel Type", "Select Panel Type First");
    await addPanel(product);
    await verifyLength(product);
    await page.waitForSelector("#chosen [data-remove]");
    await page.click("#chosen [data-remove]");
    await assertSelection("Select Accessories", "Select Accessories First");
    await next();
    await page.waitForSelector("#make-order");
    await assertHighlights([/^3$/, /3 loads · .+ KG average per load/]);
    assert.doesNotMatch(await page.text("main"), oldTitles);
    console.log(`PASS ${role} Create and Edit Order: section titles, empty states, Product Master limits and multi-load highlighting`);
  }
  assert.deepEqual(page.errors, []);
} finally {
  await page.close();
}
