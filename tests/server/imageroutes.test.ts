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

function makePng(width: number, height: number): Buffer {
  const buf = Buffer.alloc(33);
  buf.writeUInt32BE(0x89504e47, 0);
  buf.writeUInt32BE(0x0d0a1a0a, 4);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeWebp(width: number, height: number): Buffer {
  const buf = Buffer.alloc(30);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(22, 4);
  buf.write("WEBP", 8, "ascii");
  buf.write("VP8X", 12, "ascii");
  buf.writeUInt32LE(10, 16);
  buf.writeUIntLE(width - 1, 24, 3);
  buf.writeUIntLE(height - 1, 27, 3);
  return buf;
}

function makeGif(width: number, height: number): Buffer {
  const buf = Buffer.alloc(10);
  buf.write("GIF89a", 0, "ascii");
  buf.writeUInt16LE(width, 6);
  buf.writeUInt16LE(height, 8);
  return buf;
}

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
  bytes: BlobPart | Buffer = makePng(64, 64),
  type = "image/png",
  name = "sprite.png",
) {
  const part: BlobPart = Buffer.isBuffer(bytes) ? new Uint8Array(bytes) : bytes;
  const form = new FormData();
  form.append("image", new Blob([part], { type }), name);
  return form;
}

describe("imageRoutes", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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

    it("returns 400 for corrupted image bytes", async () => {
      const { status, body } = await request(
        createTestApp(true),
        "/api/images/bio-1",
        { method: "POST", body: imageForm("not-an-image") },
      );

      expect(status).toBe(400);
      expect(body.error).toBe("Invalid or corrupted image file");
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns 400 when file content is a disallowed format with a spoofed MIME type", async () => {
      const { status, body } = await request(
        createTestApp(true),
        "/api/images/bio-1",
        { method: "POST", body: imageForm(makeGif(64, 64), "image/png") },
      );

      expect(status).toBe(400);
      expect(body.error).toBe("Only PNG, JPEG, and WebP images are allowed");
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns 400 when image dimensions exceed 512x512", async () => {
      const wide = await request(createTestApp(true), "/api/images/bio-1", {
        method: "POST",
        body: imageForm(makePng(513, 100)),
      });
      const tall = await request(createTestApp(true), "/api/images/bio-1", {
        method: "POST",
        body: imageForm(makePng(100, 513)),
      });

      expect(wide.status).toBe(400);
      expect(wide.body.error).toContain("512x512");
      expect(tall.status).toBe(400);
      expect(tall.body.error).toContain("512x512");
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

    it("stores image bytes with header-derived MIME type and returns id and url", async () => {
      const webp = makeWebp(128, 128);
      mockQuery.mockResolvedValueOnce({ rowCount: 1 });

      const { status, body } = await request(
        createTestApp(true),
        "/api/images/bio-1",
        { method: "POST", body: imageForm(webp, "image/webp", "a.webp") },
      );

      expect(status).toBe(201);
      expect(body.url).toBe(`/api/images/${body.id}`);
      expect(mockQuery).toHaveBeenCalledWith(
        "INSERT INTO profile_images (id, profile_id, mime_type, data) VALUES ($1, $2, $3, $4)",
        [body.id, "bio-1", "image/webp", webp],
      );
    });

    it("stores header-derived image/png MIME type when uploaded as image/jpeg", async () => {
      const png = makePng(64, 64);
      mockQuery.mockResolvedValueOnce({ rowCount: 1 });

      const { status, body } = await request(
        createTestApp(true),
        "/api/images/bio-1",
        {
          method: "POST",
          body: imageForm(png, "image/jpeg", "mismatched.jpg"),
        },
      );

      expect(status).toBe(201);
      expect(mockQuery).toHaveBeenCalledWith(
        "INSERT INTO profile_images (id, profile_id, mime_type, data) VALUES ($1, $2, $3, $4)",
        [body.id, "bio-1", "image/png", png],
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
      const bytes = makePng(64, 64);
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
