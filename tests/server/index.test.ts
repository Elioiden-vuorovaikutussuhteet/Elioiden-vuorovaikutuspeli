import type { AddressInfo } from "node:net";
import type { NextFunction, Request, Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockInitDb, mockHashSync, mockRequireAdmin } = vi.hoisted(() => ({
  mockInitDb: vi.fn(),
  mockHashSync: vi.fn(() => "hashed-dev-password"),
  mockRequireAdmin: vi.fn(),
}));

vi.mock("dotenv", () => ({ default: { config: vi.fn() } }));
vi.mock("bcrypt", () => ({ default: { hashSync: mockHashSync } }));
vi.mock("../../server/db", () => ({ initDb: mockInitDb }));

vi.mock("../../server/auth", () => ({
  default: (_req: Request, res: Response) => res.json({ mounted: "auth" }),
  requireAdmin: (req: Request, res: Response, next: NextFunction) =>
    mockRequireAdmin(req, res, next),
}));
vi.mock("../../server/configRoutes", () => ({
  default: (_req: Request, res: Response) => res.json({ mounted: "configs" }),
}));
vi.mock("../../server/profileRoutes", () => ({
  profileRoutes: (_req: Request, res: Response) =>
    res.json({ mounted: "profiles" }),
}));
vi.mock("../../server/imageRoutes", () => ({
  default: (_req: Request, res: Response) => res.json({ mounted: "images" }),
}));

import { createApp, startServer } from "../../server/index";

const ENV_KEYS = [
  "NODE_ENV",
  "SESSION_SECRET",
  "ADMIN_PASSWORD_HASH",
  "DEV_ADMIN_PASSWORD",
] as const;

const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

describe("server/index", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInitDb.mockResolvedValue(undefined);
    mockRequireAdmin.mockImplementation((_req, _res, next: NextFunction) =>
      next(),
    );
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key];
      else process.env[key] = savedEnv[key];
    }
    vi.restoreAllMocks();
  });

  it("throws when required env vars are missing outside development", () => {
    process.env.NODE_ENV = "production";

    expect(() => createApp()).toThrow("Missing required environment variables");
  });

  it("auto-generates secrets when NODE_ENV is development", () => {
    process.env.NODE_ENV = "development";

    createApp();

    expect(process.env.SESSION_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(mockHashSync).toHaveBeenCalledWith("admin", 10);
    expect(process.env.ADMIN_PASSWORD_HASH).toBe("hashed-dev-password");
  });

  it("mounts health, helmet headers, feature routers, and admin-protected /api/hello", async () => {
    process.env.NODE_ENV = "test";
    process.env.SESSION_SECRET = "test-secret";
    process.env.ADMIN_PASSWORD_HASH = "test-hash";

    const server = await startServer(0);
    expect(server).toBeDefined();

    try {
      expect(mockInitDb).toHaveBeenCalledOnce();
      const { port } = server!.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${port}`;

      const health = await fetch(`${baseUrl}/api/health`);
      expect(health.status).toBe(200);
      expect(health.headers.get("x-content-type-options")).toBe("nosniff");
      expect(await health.json()).toEqual({ status: "ok" });

      for (const route of ["auth", "configs", "profiles", "images"]) {
        const res = await fetch(`${baseUrl}/api/${route}`);
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ mounted: route });
      }

      mockRequireAdmin.mockImplementationOnce((_req, res: Response) =>
        res.status(401).json({ error: "Unauthorized" }),
      );
      expect((await fetch(`${baseUrl}/api/hello`)).status).toBe(401);

      const hello = await fetch(`${baseUrl}/api/hello`);
      expect(hello.status).toBe(200);
      expect(await hello.json()).toEqual({
        message: "Logged in as admin",
        status: "success",
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server!.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });

  it("exits with code 1 when initDb rejects", async () => {
    process.env.NODE_ENV = "production";
    process.env.SESSION_SECRET = "secret";
    process.env.ADMIN_PASSWORD_HASH = "hash";
    mockInitDb.mockRejectedValueOnce(new Error("DB down"));
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);

    const server = await startServer(0);

    expect(server).toBeUndefined();
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});