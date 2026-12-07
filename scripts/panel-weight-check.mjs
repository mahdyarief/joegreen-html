import assert from "node:assert/strict";
import { api } from "../js/api.js";
import { auth } from "../js/auth.js";
import { snapshotItem } from "../js/mock/orders.js";
import { currentPlanDensity } from "../js/api/planning-master-data.js";
import { restoreMockSnapshot, saveNow, STATE_KEY } from "../js/mock/persist.js";

const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
const roles = await api.auth.roles();
const admin = await api.auth.demoUser(roles.find(role => role.name === "Admin").id);
auth.save(admin);

assert.equal((await api.panelWeights.list()).meta.total, 280);
const seedProfile = (await api.panelWeights.list({ panelType: "XS_L_SHAPE", pageSize: 100 })).data
  .find(row => row.id === "sheet1-37-F");
assert.equal(seedProfile.dryWeightPerM2, 257.8);
await assert.rejects(api.panelWeights.create(seedProfile), /already exists/);
await assert.rejects(api.panelWeights.update(seedProfile.id, { ...seedProfile, dryWeightPerM2: 0 }), /positive dry weight/);
const { panelType, thicknessMm, diameterMm, hollowCount, widthMm } = seedProfile;
const matchingPanel = { panelType, thicknessMm, diameterMm, hollowCount, widthMm, category: "PANEL", status: "PUBLISHED",
  wireType: "NON_WIRE_V", wiredCode: "00", name: "XS L Shape from Panel Weight", minLengthMm: 500, maxLengthMm: 3300 };
assert.equal((await api.products.panelWeight(matchingPanel)).id, seedProfile.id);
assert.equal(await api.products.panelWeight({ ...matchingPanel, wireType: "WIRED" }), null);
assert.equal(await api.products.panelWeight({ ...matchingPanel, widthMm: 600 }), null);
assert.equal(await api.products.panelWeight({ ...matchingPanel, source: "BC" }), null);
const localPanel = await api.products.create({ ...matchingPanel, panelWeightProfileId: seedProfile.id });
const savedOrderLine = snapshotItem(localPanel, 1, 3000, "test-panel-weight");
const withoutSo = { sourceType: "WITHOUT_SO", ProductMasterId: localPanel.id, dryWeightPerM2: 257.8 };
await assert.rejects(api.panelWeights.update(seedProfile.id, { ...seedProfile, widthMm: 400 }), /in use/);
const updatedWeight = 249.21; // Staging BC weight for PL1504010300XXXXN00.
await api.panelWeights.update(seedProfile.id, { ...seedProfile, dryWeightPerM2: updatedWeight });
assert.equal((await api.products.get(localPanel.id)).dryWeightPerM2, updatedWeight);
assert.equal((await api.productionPlannings.products()).find(row => row.id === localPanel.id).dryWeightPerM2, updatedWeight);
assert.equal(currentPlanDensity(withoutSo).dryWeightPerM2, updatedWeight);
assert.equal(savedOrderLine.snapDryWeightPerM2, 257.8);
assert.equal(currentPlanDensity({ ...withoutSo, sourceType: "SO" }).dryWeightPerM2, 257.8);
assert.equal(snapshotItem(await api.products.get(localPanel.id), 1, 3000, "next-order").snapDryWeightPerM2, updatedWeight);
const waterproof = {
  panelType: "XS_WATERPROOF", wireCategory: "WIRED", thicknessMm: 100, diameterMm: 64,
  hollowCount: 7, widthMm: 600, dryWeightPerM2: 149.08,
}; // Staging ProductMaster PW1006407600XXXXW30.
const profileAdded = await api.panelWeights.create(waterproof);
assert.ok(profileAdded.id && profileAdded.id !== seedProfile.id);
auth.save({ ...admin, permissions: ["settings.system_setting.read"] });
await assert.rejects(api.panelWeights.update(seedProfile.id, seedProfile), /permission/);
auth.save(admin);
assert.equal(saveNow(), true);
const snapshot = JSON.parse(storage.get(STATE_KEY)).data;
assert.ok(JSON.parse(storage.get(STATE_KEY)).data.arrays.panelWeights.some(row => row.id === seedProfile.id && row.dryWeightPerM2 === updatedWeight));
await api.panelWeights.update(seedProfile.id, seedProfile);
restoreMockSnapshot(snapshot);
assert.equal((await api.products.get(localPanel.id)).dryWeightPerM2, updatedWeight);
assert.equal((await api.panelWeights.list({ panelType: "XS_WATERPROOF" })).data[0].dryWeightPerM2, 149.08);
console.log("PASS Panel Weight: initial data, exact matching, permissions, create and edit, local products, snapshots and persistence");
