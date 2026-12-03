import express, { type Request } from "express";
import type { AddressInfo } from "node:net";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";

vi.mock("bcrypt", () => ({ default: { compare: vi.fn() } }));

import bcrypt from "bcrypt";
import authRouter, { requireAdmin } from "../../server/auth";

const mockCompare = bcrypt.compare as unknown as Mock;
let ipSeq = 1;

function createTestApp(sessionOverrides: Record<string, unknown> = {}) {
  const session = {
    regenerate: vi.fn((cb: (err?: unknown) => void) => cb()),
    save: vi.fn((cb: (err?: unknown) => void) => cb()),
    destroy: vi.fn((cb: (err?: unknown) => void) => cb()),
    ...sessionOverrides,
  };

  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = session as unknown as Request["session"];
    next();
  });
  app.use("/api/auth", authRouter);
  app.get("/protected", requireAdmin, (_req, res) => res.json({ ok: true }));

  return { app, session };
}

async function request(
  app: express.Express,
  path: string,
  options?: RequestInit,
  ip = `10.0.0.${ipSeq++}`,
) {
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      ...options,
      headers: {
        "x-forwarded-for": ip,
        ...(options?.body ? { "content-type": "application/json" } : {}),
        ...options?.headers,
      },
    });
    return { status: res.status, headers: res.headers, body: await res.json() };
  } finally {
    server.close();
  }
}

const login = (app: express.Express, payload: unknown, ip?: string) =>
  request(
    app,
    "/api/auth/login",
    { method: "POST", body: JSON.stringify(payload) },
    ip,
  );

describe("server/auth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("ADMIN_PASSWORD_HASH", "stored-hash");
    vi.stubEnv("NODE_ENV", "test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("POST /api/auth/login", () => {
    it("returns 400 when password is missing or not a string", async () => {
      const { app } = createTestApp();

      expect((await login(app, {})).status).toBe(400);
      expect((await login(app, { password: 123 })).status).toBe(400);
      expect(mockCompare).not.toHaveBeenCalled();
    });

    it("returns 500 when ADMIN_PASSWORD_HASH is unset", async () => {
      vi.stubEnv("ADMIN_PASSWORD_HASH", "");
      const { app } = createTestApp();

      const { status, body } = await login(app, { password: "secret" });
      expect(status).toBe(500);
      expect(body.error).toBe("Login failed");
    });

    it("returns 401 on wrong password", async () => {
      mockCompare.mockResolvedValueOnce(false);
      const { app } = createTestApp();

      const { status, body } = await login(app, { password: "wrong" });
      expect(status).toBe(401);
      expect(body.error).toBe("Wrong password");
    });

    it("regenerates session, sets admin user, and saves on valid password", async () => {
      mockCompare.mockResolvedValueOnce(true);
      const { app, session } = createTestApp();

      const { status, body } = await login(app, { password: "correct" });

      expect(status).toBe(200);
      expect(body).toEqual({ authenticated: true });
      expect(mockCompare).toHaveBeenCalledWith("correct", "stored-hash");
      expect(session.regenerate).toHaveBeenCalledOnce();
      expect(session.save).toHaveBeenCalledOnce();
      expect(session).toMatchObject({ user: { id: "admin", isAdmin: true } });
    });

    it("returns 500 when bcrypt, regenerate, or save fails", async () => {
      mockCompare.mockRejectedValueOnce(new Error("bcrypt fail"));
      expect((await login(createTestApp().app, { password: "x" })).status).toBe(
        500,
      );

      mockCompare.mockResolvedValueOnce(true);
      const regenErr = createTestApp({
        regenerate: vi.fn((cb) => cb(new Error("regen"))),
      });
      expect((await login(regenErr.app, { password: "x" })).status).toBe(500);

      mockCompare.mockResolvedValueOnce(true);
      const saveErr = createTestApp({
        save: vi.fn((cb) => cb(new Error("save"))),
      });
      expect((await login(saveErr.app, { password: "x" })).status).toBe(500);
    });

    it("rate-limits after 8 login attempts from the same IP", async () => {
      mockCompare.mockResolvedValue(false);
      const { app } = createTestApp();
      const ip = "10.0.1.99";

      for (let i = 0; i < 8; i++) {
        expect((await login(app, { password: "bad" }, ip)).status).toBe(401);
      }

      const blocked = await login(app, { password: "bad" }, ip);
      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toContain("Too many login attempts");
    });
  });

  describe("POST /api/auth/logout", () => {
    it("destroys session and clears the admin.sid cookie", async () => {
      vi.stubEnv("NODE_ENV", "production");
      const { app, session } = createTestApp({
        user: { id: "admin", isAdmin: true },
      });

      const { status, headers, body } = await request(app, "/api/auth/logout", {
        method: "POST",
      });

      expect(status).toBe(200);
      expect(body).toEqual({ authenticated: false });
      expect(session.destroy).toHaveBeenCalledOnce();

      const cookie = headers.get("set-cookie") ?? "";
      expect(cookie).toContain("admin.sid=;");
      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("SameSite=Strict");
      expect(cookie).toContain("Secure");
    });

    it("returns 500 when session.destroy fails", async () => {
      const { app } = createTestApp({
        destroy: vi.fn((cb) => cb(new Error("destroy fail"))),
      });

      const { status, body } = await request(app, "/api/auth/logout", {
        method: "POST",
      });

      expect(status).toBe(500);
      expect(body.error).toBe("Logout failed");
    });
  });

  describe("GET /api/auth/me and requireAdmin", () => {
    it("reflects session admin state and enforces requireAdmin", async () => {
      const guest = createTestApp();
      expect((await request(guest.app, "/api/auth/me")).body).toEqual({
        authenticated: false,
      });
      expect((await request(guest.app, "/protected")).status).toBe(401);

      const admin = createTestApp({ user: { id: "admin", isAdmin: true } });
      expect((await request(admin.app, "/api/auth/me")).body).toEqual({
        authenticated: true,
      });
      expect((await request(admin.app, "/protected")).status).toBe(200);
    });
  });
});