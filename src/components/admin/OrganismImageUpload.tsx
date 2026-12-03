import { useRef, useState, type ChangeEvent } from "react";
import { Box, Button, Typography } from "@mui/material";
import { resolveOrganismImageUrl } from "../../game/data/organisms";

interface OrganismImageUploadProps {
  profileId: string;
  imageUrl: string;
  readOnly?: boolean;
  onChange: (url: string) => void;
}

export function OrganismImageUpload({
  profileId,
  imageUrl,
  readOnly = false,
  onChange,
}: OrganismImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSrc = imageUrl.trim()
    ? resolveOrganismImageUrl(imageUrl.trim())
    : "";

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("image", file);

      const res = await fetch(`/api/images/${encodeURIComponent(profileId)}`, {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const fallback =
          res.status === 413
            ? "Image file is too large"
            : `Upload failed (${res.status})`;
        throw new Error(data?.error || fallback);
      }
      if (!data?.url) {
        throw new Error("Upload failed");
      }

      onChange(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        p: 2,
        border: "1px solid",
        borderColor: "#9bbee9",
        borderRadius: 2,
        backgroundColor: "#f8fafc",
      }}
    >
      <Box
        sx={{
          width: 128,
          height: 128,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          backgroundColor: "#fff",
          overflow: "hidden",
        }}
      >
        {previewSrc ? (
          <Box
            component="img"
            src={previewSrc}
            alt="Organism preview"
            sx={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        ) : (
          <Typography variant="caption" color="text.secondary">
            No image
          </Typography>
        )}
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
        <Typography variant="subtitle2">Organism image</Typography>

        {!readOnly && (
          <Box>
            <input
              ref={inputRef}
              type="file"
              aria-label="Upload organism image"
              accept="image/png,image/jpeg,image/webp"
              hidden
              disabled={uploading}
              onChange={handleFileChange}
            />
            <Button
              variant="outlined"
              size="small"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? "Uploading…" : "Change image"}
            </Button>
          </Box>
        )}

        {error && (
          <Typography role="alert" variant="caption" color="error">
            {error}
          </Typography>
        )}
      </Box>
    </Box>
  );
}