// These use a real database, so they only run when TEST_MONGO_URI is set.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret";
const { test, before, beforeEach, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const app = require("./app");
const { authRoutes } = require("./auth");
const { claimOldVehicles } = require("./claim");
const { User, Vehicle, Maintenance } = require("./models");

const PASSWORD = "correct horse";
const CAR = { brand: "Maruti", model: "Swift", year: 2020, mileage: 30000 };

describe("login", { skip: !process.env.TEST_MONGO_URI && "TEST_MONGO_URI is not set" }, () => {
  let server, base;
  let visitor = 0; // a new address per test, so the login limiter does not carry over
  before(async () => {
    // The random name keeps these tests away from any real database.
    await mongoose.connect(process.env.TEST_MONGO_URI, { dbName: `car_test_${process.pid}_${Date.now()}` });
    await Promise.all([User.init(), Vehicle.init(), Maintenance.init()]);
    await new Promise((ok) => { server = app.listen(0, ok); });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  beforeEach(async () => {
    visitor += 1;
    await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  });
  after(async () => {
    server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  async function call(path, body, token, url = base) {
    const res = await fetch(url + path, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": `10.0.0.${visitor}`,
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }
  const signUp = async (username) => (await call("/register", { username, password: PASSWORD })).body.token;

  test("register, then log in", async () => {
    assert.ok(await signUp("asha"));
    assert.ok((await call("/login", { username: " Asha ", password: PASSWORD })).body.token);
    assert.equal((await call("/login", { username: "asha", password: "wrong pass" })).status, 401);
    assert.equal((await call("/login", { username: "nobody", password: PASSWORD })).status, 401);
    assert.equal((await call("/login", { username: { $ne: null }, password: PASSWORD })).status, 400);
    assert.equal(JSON.stringify(await User.find()).includes(PASSWORD), false);
  });

  test("registration rules", async () => {
    await signUp("asha");
    assert.equal((await call("/register", { username: "ASHA", password: PASSWORD })).status, 409);
    assert.equal((await call("/register", { username: "ab", password: PASSWORD })).status, 400);
    assert.equal((await call("/register", { username: "ravi", password: "short" })).status, 400);
  });

  test("people only reach their own vehicles", async () => {
    const [asha, ravi] = [await signUp("asha"), await signUp("ravi")];
    const { _id } = (await call("/addVehicle", CAR, asha)).body;
    const service = { vehicle_id: _id, service_type: "Oil Change", service_date: "2026-12-01", cost: 1500 };
    assert.equal((await call("/addMaintenance", service, asha)).status, 201);
    assert.equal((await call(`/maintenance/${_id}`, null, asha)).body.length, 1);
    assert.equal((await call("/vehicles", null, asha)).body.length, 1);
    assert.deepEqual((await call("/vehicles", null, ravi)).body, []);
    assert.equal((await call(`/maintenance/${_id}`, null, ravi)).status, 404);
    assert.equal((await call("/addMaintenance", service, ravi)).status, 404);
  });

  test("forged and expired tokens are refused", async () => {
    const subject = new mongoose.Types.ObjectId().toString();
    for (const token of [
      jwt.sign({}, "x".repeat(40), { subject }),
      jwt.sign({}, process.env.JWT_SECRET, { subject, expiresIn: -1 }),
      jwt.sign({}, null, { subject, algorithm: "none" }),
    ]) assert.equal((await call("/vehicles", null, token)).status, 401);
  });

  test("repeated attempts are blocked", async (t) => {
    const strictApp = express();
    strictApp.set("trust proxy", 1);
    const strict = strictApp.use(express.json(), authRoutes({ limit: 2 })).listen(0);
    t.after(() => strict.close());
    const url = `http://127.0.0.1:${strict.address().port}`;
    const guess = async () => (await call("/login", { username: "asha", password: "guess guess" }, null, url)).status;
    assert.deepEqual([await guess(), await guess(), await guess()], [401, 401, 429]);
  });

  test("each demo is private and expires, real data does not", async () => {
    const [one, two] = [(await call("/demo", {})).body.token, (await call("/demo", {})).body.token];
    const cars = (await call("/vehicles", null, one)).body;
    assert.equal(cars.length, 2);
    assert.equal((await call(`/maintenance/${cars[0]._id}`, null, one)).body.length, 3);
    assert.equal((await call(`/maintenance/${cars[0]._id}`, null, two)).status, 404);

    const added = (await call("/addVehicle", CAR, one)).body;
    const service = { service_type: "Oil Change", service_date: "2026-12-01", cost: 1500 };
    await call("/addMaintenance", { ...service, vehicle_id: added._id }, one);
    assert.equal((await call("/vehicles", null, two)).body.length, 2);
    assert.equal(await Vehicle.countDocuments({ expiresAt: { $exists: false } }), 0);
    assert.equal(await Maintenance.countDocuments({ expiresAt: { $exists: false } }), 0);

    const asha = await signUp("asha");
    const real = (await call("/addVehicle", CAR, asha)).body;
    await call("/addMaintenance", { ...service, vehicle_id: real._id }, asha);
    assert.equal(await Vehicle.countDocuments({ expiresAt: { $exists: false } }), 1);
    assert.equal(await Maintenance.countDocuments({ expiresAt: { $exists: false } }), 1);
    for (const model of [Vehicle, Maintenance]) {
      const index = (await model.collection.indexes()).find((i) => i.key.expiresAt);
      assert.equal(index.expireAfterSeconds, 0);
    }
  });

  test("old vehicles go to one account, once", async () => {
    const asha = await signUp("asha");
    await call("/addVehicle", CAR, await signUp("ravi"));
    await Vehicle.collection.insertOne({ brand: "Toyota", model: "Innova" });
    assert.equal(await claimOldVehicles("Asha"), 1);
    assert.equal(await claimOldVehicles("asha"), 0);
    assert.deepEqual((await call("/vehicles", null, asha)).body.map((v) => v.model), ["Innova"]);
    await assert.rejects(claimOldVehicles("nobody"), /no account/);
  });
});
