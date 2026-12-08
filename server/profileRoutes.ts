import { randomUUID } from "node:crypto";
import { Router } from "express";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "./db";
import { requireAdmin } from "./auth";

const IMAGE_URL_RE = /\/api\/images\/([0-9a-f-]{36})/gi;

const createProfileSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/).min(1).max(64),
  name: z.string().trim().min(1).max(128),
  cloneFrom: z.string().min(1).max(64).optional(),
});

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(128).optional(),
    is_active: z.literal(true).optional(),
  })
  .refine((data) => data.name !== undefined || data.is_active !== undefined, {
    message: "Provide name and/or is_active: true",
  });

function rewriteImageUrls(
  config: unknown,
  idMap: Map<string, string>,
): string {
  return JSON.stringify(config).replace(
    IMAGE_URL_RE,
    (match, oldId: string) => {
      const newId = idMap.get(oldId.toLowerCase());
      return newId ? `/api/images/${newId}` : match;
    },
  );
}

async function cloneProfileData(
  client: PoolClient,
  sourceProfileId: string,
  targetProfileId: string,
): Promise<void> {
  const { rows: images } = await client.query<{ id: string }>(
    "SELECT id FROM profile_images WHERE profile_id = $1",
    [sourceProfileId],
  );

  if (images.length === 0) {
    await client.query(
      `INSERT INTO game_configs (profile_id, domain, config)
       SELECT $1, domain, config FROM game_configs WHERE profile_id = $2`,
      [targetProfileId, sourceProfileId],
    );
    return;
  }

  const idMap = new Map<string, string>();
  for (const { id: oldId } of images) {
    const newId = randomUUID();
    idMap.set(oldId.toLowerCase(), newId);
    await client.query(
      `INSERT INTO profile_images (id, profile_id, mime_type, data)
       SELECT $1, $2, mime_type, data
       FROM profile_images
       WHERE id = $3 AND profile_id = $4`,
      [newId, targetProfileId, oldId, sourceProfileId],
    );
  }

  const { rows: configs } = await client.query<{
    domain: string;
    config: unknown;
  }>(
    "SELECT domain, config FROM game_configs WHERE profile_id = $1",
    [sourceProfileId],
  );

  for (const { domain, config } of configs) {
    await client.query(
      `INSERT INTO game_configs (profile_id, domain, config)
       VALUES ($1, $2, $3::jsonb)`,
      [targetProfileId, domain, rewriteImageUrls(config, idMap)],
    );
  }
}

export const profileRoutes = Router();
profileRoutes.use(requireAdmin);

profileRoutes.get("/", async (_req, res) => {
  const { rows } = await pool.query(
    "SELECT id, name, is_active, created_at FROM profiles ORDER BY created_at ASC",
  );
  res.json(rows);
});

profileRoutes.post("/", async (req, res) => {
  const parsed = createProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Invalid profile" });
    return;
  }

  const { id, name, cloneFrom } = parsed.data;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "INSERT INTO profiles (id, name) VALUES ($1, $2) RETURNING id, name, is_active, created_at",
      [id, name],
    );

    if (cloneFrom) {
      const { rowCount } = await client.query(
        "SELECT 1 FROM profiles WHERE id = $1",
        [cloneFrom],
      );
      if (rowCount === 0) {
        await client.query("ROLLBACK");
        res.status(404).json({ error: `Unknown source profile: ${cloneFrom}` });
        return;
      }
      await cloneProfileData(client, cloneFrom, id);
    }

    await client.query("COMMIT");
    res.status(201).json(rows[0]);
  } catch (err: unknown) {
    await client.query("ROLLBACK").catch(() => {});
    if ((err as { code?: string })?.code === "23505") {
      res.status(409).json({ error: "Profile ID already exists." });
      return;
    }
    throw err;
  } finally {
    client.release();
  }
});

profileRoutes.patch("/:profileId", async (req, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Invalid update" });
    return;
  }

  const { profileId } = req.params;
  const { name, is_active } = parsed.data;
  if (profileId === "default" && name !== undefined) {
    res.status(403).json({ error: "Cannot rename the default profile." });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (is_active) {
      await client.query(
        "UPDATE profiles SET is_active = false WHERE is_active = true",
      );
    }

    const { rows } = await client.query(
      `UPDATE profiles
       SET name = COALESCE($2, name),
           is_active = CASE WHEN $3::boolean THEN true ELSE is_active END
       WHERE id = $1
       RETURNING id, name, is_active, created_at`,
      [profileId, name ?? null, Boolean(is_active)],
    );

    if (rows.length === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Profile not found." });
      return;
    }

    await client.query("COMMIT");
    res.json(rows[0]);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
});

profileRoutes.delete("/:profileId", async (req, res) => {
  const { profileId } = req.params;
  if (profileId === "default") {
    res.status(400).json({ error: "Cannot delete the default profile." });
    return;
  }

  const { rows } = await pool.query(
    "SELECT is_active FROM profiles WHERE id = $1",
    [profileId],
  );
  if (rows.length === 0) {
    res.status(404).json({ error: "Profile not found." });
    return;
  }
  if (rows[0].is_active) {
    res.status(400).json({ error: "Cannot delete the active profile." });
    return;
  }

  const { rowCount } = await pool.query(
    "DELETE FROM profiles WHERE id = $1 AND is_active = false",
    [profileId],
  );
  if (rowCount === 0) {
    res.status(400).json({ error: "Cannot delete the active profile." });
    return;
  }
  res.sendStatus(204);
});