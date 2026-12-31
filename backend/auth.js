const bcrypt = require("bcryptjs");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const { User } = require("./models");

const MIN_SECRET_LENGTH = 32;
const secret = () => process.env.JWT_SECRET || "";
const hasStrongSecret = () => secret().length >= MIN_SECRET_LENGTH;

const DEMO_HOURS = 24;

const createToken = (userId) =>
  jwt.sign({}, secret(), { subject: String(userId), expiresIn: "7d", algorithm: "HS256" });

const createDemoToken = (userId) =>
  jwt.sign({ demo: true }, secret(), { subject: String(userId), expiresIn: `${DEMO_HOURS}h`, algorithm: "HS256" });

function requireLogin(req, res, next) {
  const [scheme, token] = (req.get("Authorization") || "").split(" ");
  try {
    if (scheme !== "Bearer") throw new Error("No token");
    const payload = jwt.verify(token, secret(), { algorithms: ["HS256"] });
    req.userId = payload.sub;
    // Whatever a demo visitor adds is deleted along with the demo.
    req.expiresAt = payload.demo ? new Date(payload.exp * 1000) : undefined;
  } catch {
    return res.status(401).json({ error: "Please log in" });
  }
  next();
}

function readCredentials(req, res, next) {
  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Enter a username and password" });
  }
  req.credentials = { username: username.trim().toLowerCase(), password };
  next();
}

function authRoutes({ limit = 20 } = {}) {
  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in 15 minutes" },
  });

  router.post("/register", limiter, readCredentials, async (req, res) => {
    const { username, password } = req.credentials;
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      return res.status(400).json({ error: "Username needs 3 to 30 letters, numbers or underscores" });
    }
    // bcrypt ignores everything after 72 bytes, so longer passwords are refused.
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ error: "Password needs 8 to 72 characters" });
    }
    try {
      const user = await User.create({ username, passwordHash: await bcrypt.hash(password, 10) });
      res.status(201).json({ token: createToken(user._id), username });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: "That username is taken" });
      throw err;
    }
  });

  router.post("/login", limiter, readCredentials, async (req, res) => {
    const { username, password } = req.credentials;
    const user = await User.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Wrong username or password" });
    }
    res.json({ token: createToken(user._id), username });
  });

  return router;
}

module.exports = { authRoutes, createToken, createDemoToken, DEMO_HOURS, hasStrongSecret, requireLogin, MIN_SECRET_LENGTH };
