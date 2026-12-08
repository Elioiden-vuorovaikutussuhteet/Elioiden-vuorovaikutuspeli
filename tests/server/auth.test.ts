import express from "express";
import "express-session";
import bcrypt from "bcrypt";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import authRouter, {
  requireAdmin,
  SESSION_COOKIE_NAME,
} from "../../server/auth";

type MockSession = {
  user?: { id: string; isAdmin: boolean };
  regenerate: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
};

const VALID_PASSWORD = "correct-password";
const PASSWORD_HASH = bcrypt.hashSync(VALID_PASSWORD, 4);

let server: Server;
let baseUrl: string;
let sessionMock: MockSession;
let ipCounter = 0;

function nextIp(): string {
  ipCounter += 1;
  return `10.0.0.${ipCounter}`;
}

function postJson(path: string, body: unknown, ip = nextIp()) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": ip,
    },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = sessionMock as unknown as typeof req.session;
    next();
  });
  app.use("/api/auth", authRouter);
  app.get("/protected", requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });

  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(
  () =>
    new Promise<void>((res, rej) => server.close((e) => (e ? rej(e) : res()))),
);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.stubEnv("ADMIN_PASSWORD_HASH", PASSWORD_HASH);
  vi.stubEnv("NODE_ENV", "test");
  sessionMock = {
    regenerate: vi.fn((cb: (err?: unknown) => void) => cb(null)),
    save: vi.fn((cb: (err?: unknown) => void) => cb(null)),
    destroy: vi.fn((cb: (err?: unknown) => void) => cb(null)),
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("authRoutes", () => {
  describe("POST /api/auth/login", () => {
    it.each([
      { label: "missing", body: {} },
      { label: "non-string", body: { password: 123 } },
      { label: "empty", body: { password: "" } },
      { label: "over 128 chars", body: { password: "a".repeat(129) } },
    ])("returns 400 when password is $label", async ({ body }) => {
      const res = await postJson("/api/auth/login", body);

      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Invalid request" });
    });

    it("returns 500 when ADMIN_PASSWORD_HASH is unset", async () => {
      vi.stubEnv("ADMIN_PASSWORD_HASH", "");

      const res = await postJson("/api/auth/login", {
        password: VALID_PASSWORD,
      });

      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Login failed" });
    });

    it("returns 401 on wrong password", async () => {
      const res = await postJson("/api/auth/login", { password: "wrong" });

      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Wrong password" });
      expect(sessionMock.regenerate).not.toHaveBeenCalled();
    });

    it("regenerates session, sets admin user, and saves on valid password", async () => {
      const res = await postJson("/api/auth/login", {
        password: VALID_PASSWORD,
      });

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ authenticated: true });
      expect(sessionMock.regenerate).toHaveBeenCalledOnce();
      expect(sessionMock.save).toHaveBeenCalledOnce();
      expect(sessionMock.user).toEqual({ id: "admin", isAdmin: true });
    });

    it("returns 500 if session regenerate or save fails", async () => {
      sessionMock.regenerate.mockImplementationOnce(
        (cb: (err?: unknown) => void) => cb(new Error("regen fail")),
      );
      const regenRes = await postJson("/api/auth/login", {
        password: VALID_PASSWORD,
      });
      expect(regenRes.status).toBe(500);

      sessionMock.save.mockImplementationOnce((cb: (err?: unknown) => void) =>
        cb(new Error("save fail")),
      );
      const saveRes = await postJson("/api/auth/login", {
        password: VALID_PASSWORD,
      });
      expect(saveRes.status).toBe(500);
    });

    it("returns 500 and logs when bcrypt throws", async () => {
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      (
        vi.spyOn(bcrypt, "compare") as unknown as MockInstance
      ).mockRejectedValueOnce(new Error("bcrypt fail"));

      const res = await postJson("/api/auth/login", {
        password: VALID_PASSWORD,
      });

      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Login failed" });
      expect(errSpy).toHaveBeenCalled();
    });

    it("rate-limits after 8 attempts from the same IP", async () => {
      const ip = "10.0.99.1";
      for (let i = 0; i < 8; i++) {
        const res = await postJson("/api/auth/login", { password: "" }, ip);
        expect(res.status).toBe(400);
      }

      const blocked = await postJson("/api/auth/login", { password: "" }, ip);
      expect(blocked.status).toBe(429);
      expect(await blocked.json()).toEqual({
        error: "Too many login attempts. Try again later.",
      });
    });
  });

  describe("POST /api/auth/logout", () => {
    it("destroys session and clears cookie with security flags", async () => {
      const res = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });
      const setCookie = res.headers.get("set-cookie") ?? "";

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ authenticated: false });
      expect(sessionMock.destroy).toHaveBeenCalledOnce();
      expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=;`);
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("SameSite=Strict");
      expect(setCookie).toContain("Path=/");
      expect(setCookie).not.toContain("Secure");
    });

    it("sets Secure attribute when clearing cookie in production", async () => {
      vi.stubEnv("NODE_ENV", "production");

      const res = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });
      const setCookie = res.headers.get("set-cookie") ?? "";

      expect(res.status).toBe(200);
      expect(setCookie).toContain("Secure");
    });

    it("returns 500 when session destroy fails", async () => {
      sessionMock.destroy.mockImplementationOnce(
        (cb: (err?: unknown) => void) => cb(new Error("destroy fail")),
      );

      const res = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });

      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Logout failed" });
    });
  });

  describe("GET /api/auth/me", () => {
    it("returns false with Cache-Control: no-store when unauthenticated", async () => {
      const res = await fetch(`${baseUrl}/api/auth/me`);

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ authenticated: false });
    });

    it("returns true with Cache-Control: no-store when logged in as admin", async () => {
      sessionMock.user = { id: "admin", isAdmin: true };

      const res = await fetch(`${baseUrl}/api/auth/me`);

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ authenticated: true });
    });
  });

  describe("requireAdmin", () => {
    it("returns 401 when user is missing or not an admin", async () => {
      const anon = await fetch(`${baseUrl}/protected`);
      expect(anon.status).toBe(401);

      sessionMock.user = { id: "guest", isAdmin: false };
      const nonAdmin = await fetch(`${baseUrl}/protected`);
      expect(nonAdmin.status).toBe(401);
    });

    it("calls next when user is an admin", async () => {
      sessionMock.user = { id: "admin", isAdmin: true };

      const res = await fetch(`${baseUrl}/protected`);

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });
  });
});
