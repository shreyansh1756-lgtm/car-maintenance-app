const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");
const { createDemoToken, DEMO_HOURS } = require("./auth");
const { Vehicle, Maintenance } = require("./models");

const daysAgo = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

// Dates move with today, so the demo always shows one OK, one due soon and one overdue service.
const sampleCars = () => [
  {
    car: { brand: "Honda", model: "City", year: 2021, mileage: 38500 },
    services: [
      { service_type: "Brake Check", service_date: daysAgo(120), cost: 1800 },
      { service_type: "Tyre Rotation", service_date: daysAgo(85), cost: 900 },
      { service_type: "Oil Change", service_date: daysAgo(20), cost: 3200 },
    ],
  },
  {
    car: { brand: "Toyota", model: "Innova", year: 2019, mileage: 82000 },
    services: [
      { service_type: "Air Filter", service_date: daysAgo(200), cost: 1100 },
      { service_type: "Oil Change", service_date: daysAgo(45), cost: 4500 },
    ],
  },
];

// Every visitor gets separate sample cars. MongoDB deletes them once expiresAt passes.
function demoRoutes({ limit = 10 } = {}) {
  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many demos started. Try again in an hour" },
  });

  router.post("/demo", limiter, async (req, res) => {
    const owner = new mongoose.Types.ObjectId();
    const expiresAt = new Date(Date.now() + DEMO_HOURS * 3600000);
    for (const { car, services } of sampleCars()) {
      const vehicle = await Vehicle.create({ ...car, owner, expiresAt });
      await Maintenance.create(services.map((s) => ({ ...s, vehicle_id: vehicle.id, expiresAt })));
    }
    res.status(201).json({ token: createDemoToken(owner) });
  });

  return router;
}

module.exports = { demoRoutes };
