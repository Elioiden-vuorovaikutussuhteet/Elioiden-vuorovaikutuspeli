import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import express from "express";
import "express-session";
import type { AddressInfo } from "net";
import { pool } from "../../server/db";
import imageRouter, { pruneProfileImages } from "../../server/imageRoutes";

const PNG_BYTES = new Uint8Array(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const VALID_ID = "11111111-1111-4111-8111-111111111111";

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
  bytes: BlobPart = PNG_BYTES,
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

  afterEach(() => {
    vi.restoreAllMocks();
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

    it("returns 400 when image file is missing, unsupported, or has spoofed MIME type", async () => {
      const missing = await request(createTestApp(true), "/api/images/bio-1", {
        method: "POST",
        body: new FormData(),
      });
      const svg = await request(createTestApp(true), "/api/images/bio-1", {
        method: "POST",
        body: imageForm("<svg/>", "image/svg+xml", "x.svg"),
      });
      const spoofed = await request(createTestApp(true), "/api/images/bio-1", {
        method: "POST",
        body: imageForm("not-actually-a-png", "image/png", "fake.png"),
      });

      expect(missing.status).toBe(400);
      expect(svg.status).toBe(400);
      expect(spoofed.status).toBe(400);
      expect(spoofed.body.error).toBe("Invalid image file content");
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

    it.each([
      { label: "PNG", bytes: PNG_BYTES, mime: "image/png", name: "a.png" },
      { label: "JPEG", bytes: JPEG_BYTES, mime: "image/jpeg", name: "a.jpg" },
      { label: "WebP", bytes: WEBP_BYTES, mime: "image/webp", name: "a.webp" },
    ])(
      "stores valid $label image bytes and returns id and url",
      async ({ bytes, mime, name }) => {
        mockQuery.mockResolvedValueOnce({ rowCount: 1 });

        const { status, body } = await request(
          createTestApp(true),
          "/api/images/bio-1",
          { method: "POST", body: imageForm(bytes, mime, name) },
        );

        expect(status).toBe(201);
        expect(body.url).toBe(`/api/images/${body.id}`);
        expect(mockQuery).toHaveBeenCalledWith(
          "INSERT INTO profile_images (id, profile_id, mime_type, data) VALUES ($1, $2, $3, $4)",
          [body.id, "bio-1", mime, Buffer.from(bytes)],
        );
      },
    );
  });

  describe("GET /api/images/:id", () => {
    it("returns 404 without querying DB when id is not a valid UUID", async () => {
      const { status } = await request(
        createTestApp(),
        "/api/images/not-a-uuid",
      );

      expect(status).toBe(404);
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns 404 when image does not exist", async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });

      const { status } = await request(
        createTestApp(),
        `/api/images/${VALID_ID}`,
      );

      expect(status).toBe(404);
      expect(mockQuery).toHaveBeenCalledOnce();
    });

    it("serves stored bytes with cache and security headers", async () => {
      const bytes = Buffer.from(PNG_BYTES);
      mockQuery.mockResolvedValueOnce({
        rows: [{ mime_type: "image/png", data: bytes }],
      });

      const { status, headers, buffer } = await request(
        createTestApp(),
        `/api/images/${VALID_ID}`,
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
            { text: `{"b":"/api/images/${id2.toUpperCase()}"}` },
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