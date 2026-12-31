const mongoose = require("mongoose");

const text = (label) => ({ type: String, trim: true, maxlength: 60, required: [true, `${label} is required`] });

// Only demo data has this. MongoDB removes a document once the time passes; without it, it stays.
const expiresAt = { type: Date, expires: 0 };

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
});

const vehicleSchema = new mongoose.Schema({
  expiresAt,
  owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  brand: text("Brand"),
  model: text("Model"),
  year: {
    type: Number,
    required: [true, "Year is required"],
    min: [1900, "Year looks too old"],
    validate: { validator: (y) => y <= new Date().getFullYear() + 1, message: "Year is in the future" },
  },
  mileage: { type: Number, required: [true, "Mileage is required"], min: [0, "Mileage can't be negative"] },
});

const maintenanceSchema = new mongoose.Schema({
  expiresAt,
  vehicle_id: {
    type: String,
    required: [true, "Vehicle is required"],
    validate: { validator: (v) => mongoose.isValidObjectId(v), message: "Invalid vehicle id" },
  },
  service_type: text("Service type"),
  service_date: {
    type: String,
    required: [true, "Service date is required"],
    validate: {
      validator: (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)),
      message: "Service date must be YYYY-MM-DD",
    },
  },
  cost: { type: Number, required: [true, "Cost is required"], min: [0, "Cost can't be negative"] },
});

module.exports = {
  User: mongoose.model("User", userSchema),
  Vehicle: mongoose.model("Vehicle", vehicleSchema),
  Maintenance: mongoose.model("Maintenance", maintenanceSchema),
};
