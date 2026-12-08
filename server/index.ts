// server/index.ts
import "./env";
import crypto from "crypto";
import bcrypt from "bcrypt";
import express from "express";
import session from "express-session";
import helmet from "helmet";
import authRouter, { requireAdmin, SESSION_COOKIE_NAME } from "./auth";
import configRouter from "./configRoutes";
import { profileRoutes } from "./profileRoutes";
import imageRouter from "./imageRoutes";
import { initDb } from "./db";

if (process.env.NODE_ENV === "development") {
  process.env.SESSION_SECRET ||= crypto.randomBytes(32).toString("hex");
  process.env.ADMIN_PASSWORD_HASH ||= bcrypt.hashSync(
    process.env.DEV_ADMIN_PASSWORD || "admin",
    10,
  );
}

if (!process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD_HASH) {
  throw new Error(
    "Missing required environment variables: SESSION_SECRET and ADMIN_PASSWORD_HASH",
  );
}

if (
  process.env.NODE_ENV === "production" &&
  process.env.SESSION_SECRET.length < 32
) {
  throw new Error("SESSION_SECRET must be at least 32 characters in production");
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set("trust proxy", 1);

app.use(helmet());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use(
  session({
    name: SESSION_COOKIE_NAME,
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 1000 * 60 * 60 * 12,
    },
  }),
);

app.use("/api/auth", authRouter);
app.use("/api/configs", configRouter);
app.use("/api/profiles", profileRoutes);
app.use("/api/images", imageRouter);
app.get("/api/hello", requireAdmin, (_req, res) => {
  res.json({ message: "Logged in as admin", status: "success" });
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    void _next;
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "Invalid JSON payload" });
      return;
    }
    console.error("Unhandled server error:", err);
    res.status(500).json({ error: "Internal server error" });
  },
);

initDb()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Express running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });