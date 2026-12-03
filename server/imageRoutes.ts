import { Router } from "express";
import crypto from "crypto";
import multer from "multer";
import { imageSize } from "image-size";
import { pool } from "./db";
import { requireAdmin } from "./auth";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const FORMAT_TO_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};
const MAX_FILE_SIZE_MB = 1;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const MAX_DIMENSION = 512;
const IMAGE_URL_RE = /\/api\/images\/([0-9a-f-]{36})/gi;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.has(file.mimetype)) cb(null, true);
    else cb(new Error("Only PNG, JPEG, and WebP images are allowed"));
  },
}).single("image");

export async function pruneProfileImages(profileId: string): Promise<void> {
  const { rows } = await pool.query(
    "SELECT config::text AS text FROM game_configs WHERE profile_id = $1",
    [profileId],
  );
  const usedIds = [
    ...new Set(
      rows.flatMap((r) =>
        Array.from(String(r.text).matchAll(IMAGE_URL_RE), (m) => m[1]),
      ),
    ),
  ];

  await pool.query(
    "DELETE FROM profile_images WHERE profile_id = $1 AND NOT (id = ANY($2::text[]))",
    [profileId, usedIds],
  );
}

const router = Router();

router.post(
  "/:profileId",
  requireAdmin,
  (req, res, next) => {
    if (req.params.profileId === "default") {
      res.status(403).json({ error: "Default profile is read-only" });
      return;
    }
    upload(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
          res
            .status(413)
            .json({ error: `Image must be at most ${MAX_FILE_SIZE_MB} MB` });
          return;
        }
        res.status(400).json({ error: err.message });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: "Image file is required" });
      return;
    }

    let dims: ReturnType<typeof imageSize>;
    try {
      dims = imageSize(req.file.buffer);
    } catch {
      res.status(400).json({ error: "Invalid or corrupted image file" });
      return;
    }

    const mimeType = dims.type ? FORMAT_TO_MIME[dims.type] : undefined;
    if (!mimeType) {
      res
        .status(400)
        .json({ error: "Only PNG, JPEG, and WebP images are allowed" });
      return;
    }

    if (
      !dims.width ||
      !dims.height ||
      dims.width > MAX_DIMENSION ||
      dims.height > MAX_DIMENSION
    ) {
      res.status(400).json({
        error: `Image dimensions must be at most ${MAX_DIMENSION}x${MAX_DIMENSION} px`,
      });
      return;
    }

    const id = crypto.randomUUID();
    try {
      await pool.query(
        "INSERT INTO profile_images (id, profile_id, mime_type, data) VALUES ($1, $2, $3, $4)",
        [id, req.params.profileId, mimeType, req.file.buffer],
      );
      res.status(201).json({ id, url: `/api/images/${id}` });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "23503") {
        res.status(404).json({ error: `Unknown profile: ${req.params.profileId}` });
        return;
      }
      console.error("Failed to upload image:", err);
      res.status(500).json({ error: "Failed to upload image" });
    }
  },
);

router.get("/:id", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT mime_type, data FROM profile_images WHERE id = $1",
      [req.params.id],
    );
    if (rows.length === 0) {
      res.status(404).end();
      return;
    }

    res.set({
      "Content-Type": rows[0].mime_type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    res.send(rows[0].data);
  } catch (err) {
    console.error("Failed to fetch image:", err);
    res.status(500).json({ error: "Failed to fetch image" });
  }
});

export default router;