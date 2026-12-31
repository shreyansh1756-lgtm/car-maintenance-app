process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("./app");
const { createToken } = require("./auth");
const { Vehicle } = require("./models");

const ID = "64b7f0c2a1b2c3d4e5f60718";
const USER = "64b7f0c2a1b2c3d4e5f60719";
const AUTH = { Authorization: `Bearer ${createToken(USER)}` };
let server, base;
before(() => new Promise((ok) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; ok(); }); }));
after(() => server.close());

const post = (path, body) =>
  fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", ...AUTH }, body: typeof body === "string" ? body : JSON.stringify(body) });

test("rejects a vehicle with missing or bad fields", async () => {
  const res = await post("/addVehicle", { brand: "Honda", year: 1800, mileage: -5 });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys((await res.json()).details).sort(), ["mileage", "model", "year"]);
});

test("saves a valid vehicle and ignores unknown fields", async (t) => {
  const create = t.mock.method(Vehicle, "create", async (v) => ({ _id: ID, ...v }));
  const res = await post("/addVehicle", { brand: "Honda", model: "City", year: 2020, mileage: 100, owner: ID, admin: true });
  assert.equal(res.status, 201);
  assert.equal("admin" in create.mock.calls[0].arguments[0], false);
  assert.equal(create.mock.calls[0].arguments[0].owner, USER);
});

test("rejects maintenance with a bad date", async () => {
  const res = await post("/addMaintenance", { vehicle_id: ID, service_type: "Oil", service_date: "yesterday", cost: 10 });
  assert.equal(res.status, 400);
});

test("rejects maintenance for a vehicle that doesn't exist", async (t) => {
  t.mock.method(Vehicle, "exists", async () => null);
  const res = await post("/addMaintenance", { vehicle_id: ID, service_type: "Oil", service_date: "2026-01-02", cost: 10 });
  assert.equal(res.status, 404);
});

test("rejects a malformed vehicle id and malformed JSON", async () => {
  assert.equal((await fetch(`${base}/maintenance/not-an-id`, { headers: AUTH })).status, 400);
  assert.equal((await post("/addVehicle", "{oops")).status, 400);
});

test("data needs a valid login", async () => {
  for (const headers of [{}, { Authorization: "Bearer nonsense" }]) {
    assert.equal((await fetch(`${base}/vehicles`, { headers })).status, 401);
    assert.equal((await fetch(`${base}/maintenance/${ID}`, { headers })).status, 401);
    assert.equal((await fetch(`${base}/addVehicle`, { method: "POST", headers })).status, 401);
    assert.equal((await fetch(`${base}/addMaintenance`, { method: "POST", headers })).status, 401);
  }
});

test("never leaks internal errors", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(Vehicle, "find", async () => { throw new Error("mongodb://user:pw@host failed"); });
  const res = await fetch(`${base}/vehicles`, { headers: AUTH });
  assert.equal(res.status, 500);
  assert.equal((await res.text()).includes("mongodb"), false);
});

test("health reports the database as down when it is", async () => {
  assert.equal((await fetch(`${base}/health`)).status, 503);
});
