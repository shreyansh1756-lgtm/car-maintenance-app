const { User, Vehicle } = require("./models");

// Vehicles added before logins existed have no owner, so nobody can see them.
// This gives them to one existing account. Running it again changes nothing.
async function claimOldVehicles(username) {
  const user = await User.findOne({ username: username.trim().toLowerCase() });
  if (!user) throw new Error(`no account named "${username}" yet`);
  const result = await Vehicle.updateMany({ owner: { $exists: false } }, { $set: { owner: user._id } });
  return result.modifiedCount;
}

module.exports = { claimOldVehicles };
