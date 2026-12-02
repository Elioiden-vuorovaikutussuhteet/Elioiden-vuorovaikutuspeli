import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import express from "express";
import type { AddressInfo } from "net";
import { pool } from "../../server/db";
import imageRouter, { pruneProfileImages } from "../../server/imageRoutes";

let mockQuery: MockInstance;

function createTestApp(isAdmin = false) {
  const app = express();
  app.use((req, _res, next) => {
    req.session = (
      isAdmin ? { user: { id: "admin", isAdmin: true } } : {}
    ) as any;
    next();
  });
  app.use("/api/images", imageRouter);
  return app;
}

async function request(
  app: express.Express,
  path: string,
  options?: RequestInit,
) {
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, options);
    const buffer = Buffer.from(await res.arrayBuffer());
    const body = res.headers.get("content-type")?.includes("application/json")
      ? JSON.parse(buffer.toString())
      : null;
    return { status: res.status, headers: res.headers, body, buffer };
  } finally {
    server.close();
  }
}

function imageForm(
  bytes: BlobPart = "png-bytes",
  type = "image/png",
  name = "sprite.png",
) {
  const form = new FormData();
  form.append("image", new Blob([bytes], { type }), name);
  return form;
}

describe("imageRoutes", () => {
  beforeEach(() => {
    mockQuery = vi.spyOn(pool, "query") as unknown as MockInstance;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("POST /api/images/:profileId", () => {
    it("returns 401 when user is not an admin", async () => {
      const { status } = await request(
        createTestApp(false),
        "/api/images/bio-1",
        { method: "POST", body: imageForm() },
      );

      expect(status).toBe(401);
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns 403 on the default profile", async () => {
      const { status, body } = await request(
        createTestApp(true),
        "/api/images/default",
        { method: "POST", body: imageForm() },
      );

      expect(status).toBe(403);
      expect(body.error).toBe("Default profile is read-only");
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns 400 when image file is missing or unsupported", async () => {
      const missing = await request(createTestApp(true), "/api/images/bio-1", {
        method: "POST",
        body: new FormData(),
      });
      const svg = await request(createTestApp(true), "/api/images/bio-1", {
        method: "POST",
        body: imageForm("<svg/>", "image/svg+xml", "x.svg"),
      });

      expect(missing.status).toBe(400);
      expect(svg.status).toBe(400);
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns 413 when file exceeds 5 MB", async () => {
      const oversized = new Uint8Array(5 * 1024 * 1024 + 1);
      const { status } = await request(
        createTestApp(true),
        "/api/images/bio-1",
        { method: "POST", body: imageForm(oversized) },
      );

      expect(status).toBe(413);
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns 404 on FK violation for unknown profile", async () => {
      mockQuery.mockRejectedValueOnce({ code: "23503" });

      const { status, body } = await request(
        createTestApp(true),
        "/api/images/missing",
        { method: "POST", body: imageForm() },
      );

      expect(status).toBe(404);
      expect(body.error).toContain("Unknown profile");
    });

    it("stores image bytes and returns id and url", async () => {
      mockQuery.mockResolvedValueOnce({ rowCount: 1 });

      const { status, body } = await request(
        createTestApp(true),
        "/api/images/bio-1",
        { method: "POST", body: imageForm("hello", "image/webp", "a.webp") },
      );

      expect(status).toBe(201);
      expect(body.url).toBe(`/api/images/${body.id}`);
      expect(mockQuery).toHaveBeenCalledWith(
        "INSERT INTO profile_images (id, profile_id, mime_type, data) VALUES ($1, $2, $3, $4)",
        [body.id, "bio-1", "image/webp", Buffer.from("hello")],
      );
    });
  });

  describe("GET /api/images/:id", () => {
    it("returns 404 when image does not exist", async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });

      const { status } = await request(createTestApp(), "/api/images/missing");
      expect(status).toBe(404);
    });

    it("serves stored bytes with cache and security headers", async () => {
      const bytes = Buffer.from([137, 80, 78, 71]);
      mockQuery.mockResolvedValueOnce({
        rows: [{ mime_type: "image/png", data: bytes }],
      });

      const { status, headers, buffer } = await request(
        createTestApp(),
        "/api/images/img-1",
      );

      expect(status).toBe(200);
      expect(buffer).toEqual(bytes);
      expect(headers.get("content-type")).toBe("image/png");
      expect(headers.get("cache-control")).toBe(
        "public, max-age=31536000, immutable",
      );
      expect(headers.get("x-content-type-options")).toBe("nosniff");
      expect(headers.get("content-security-policy")).toBe(
        "default-src 'none'; sandbox",
      );
    });
  });

  describe("pruneProfileImages", () => {
    it("deletes images not referenced by any saved config for the profile", async () => {
      const id1 = "11111111-1111-4111-8111-111111111111";
      const id2 = "22222222-2222-4222-8222-222222222222";
      mockQuery
        .mockResolvedValueOnce({
          rows: [
            { text: `{"a":"/api/images/${id1}","dup":"/api/images/${id1}"}` },
            { text: `{"b":"/api/images/${id2}"}` },
          ],
        })
        .mockResolvedValueOnce({ rowCount: 1 });

      await pruneProfileImages("bio-1");

      expect(mockQuery).toHaveBeenLastCalledWith(
        "DELETE FROM profile_images WHERE profile_id = $1 AND NOT (id = ANY($2::text[]))",
        ["bio-1", [id1, id2]],
      );
    });
  });
});