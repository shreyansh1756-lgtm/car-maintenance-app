require("dotenv").config();
const mongoose = require("mongoose");
const app = require("./app");
const { hasStrongSecret, MIN_SECRET_LENGTH } = require("./auth");
const { claimOldVehicles } = require("./claim");

const { MONGO_URI, PORT = 5000, CLAIM_VEHICLES_FOR } = process.env;
if (!MONGO_URI) {
  console.error("MONGO_URI is not set. Copy .env.example to .env and fill it in.");
  process.exit(1);
}
if (!hasStrongSecret()) {
  console.error(`JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} random characters.`);
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected ✅");
    if (!CLAIM_VEHICLES_FOR) return;
    await claimOldVehicles(CLAIM_VEHICLES_FOR)
      .then((count) => console.log(`Old vehicles given to ${CLAIM_VEHICLES_FOR}: ${count}`))
      .catch((err) => console.error("Could not claim old vehicles:", err.message));
  })
  .catch((err) => console.error("MongoDB error ❌", err.message));

app.listen(PORT, () => console.log("Server running on port", PORT));
