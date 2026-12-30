const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const mongoose = require("mongoose");
const { Vehicle, Maintenance } = require("./models");

const app = express();

// CORS_ORIGIN is a comma-separated list of allowed sites. Unset = allow all (local development).
const origins = (process.env.CORS_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors(origins.length ? { origin: origins } : {}));
app.use(express.json({ limit: "20kb" }));
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

app.get("/", (req, res) => res.send("Backend running 🚀"));

app.get("/health", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? "ok" : "degraded",
    database: dbConnected ? "connected" : "disconnected",
    uptime: process.uptime(),
  });
});

app.get("/vehicles", async (req, res) => {
  res.json(await Vehicle.find());
});

app.post("/addVehicle", async (req, res) => {
  const { brand, model, year, mileage } = req.body || {};
  res.status(201).json(await Vehicle.create({ brand, model, year, mileage }));
});

app.get("/maintenance/:vehicleId", async (req, res) => {
  const { vehicleId } = req.params;
  if (!mongoose.isValidObjectId(vehicleId)) return res.status(400).json({ error: "Invalid vehicle id" });
  res.json(await Maintenance.find({ vehicle_id: vehicleId }).sort({ service_date: 1 }));
});

app.post("/addMaintenance", async (req, res) => {
  const { vehicle_id, service_type, service_date, cost } = req.body || {};
  const record = new Maintenance({ vehicle_id, service_type, service_date, cost });
  await record.validate();
  if (!(await Vehicle.exists({ _id: vehicle_id }))) return res.status(404).json({ error: "Vehicle not found" });
  res.status(201).json(await record.save());
});

app.use((req, res) => res.status(404).json({ error: "Not found" }));

// Express 5 sends rejected promises here, so routes need no try/catch.
app.use((err, req, res, next) => {
  if (err.name === "ValidationError") {
    const details = Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.message]));
    return res.status(400).json({ error: "Validation failed", details });
  }
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err); // full error stays in the server log, never in the response
  res.status(500).json({ error: "Something went wrong" });
});

module.exports = app;
