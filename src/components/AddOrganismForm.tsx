import { useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import DynamicForm from "./DynamicForm";
import { buildDefaults, type Schema } from "./BuildDefaults";
import { type OrganismData } from "../game/data/organisms";
import { OrganismImageUpload } from "./admin/OrganismImageUpload";

interface AddOrganismFormProps {
  profileId: string;
  organisms: OrganismData[];
  organismSchema: Schema;
  onAdd: (organism: OrganismData) => void;
}

export default function AddOrganismForm({
  profileId,
  organisms,
  organismSchema,
  onAdd,
}: AddOrganismFormProps) {
  const [open, setOpen] = useState(false);

  function emptyOrganism() {
    return { ...buildDefaults(organismSchema), default_scale: 1 };
  }

  const [draft, setDraft] = useState<Record<string, unknown>>(emptyOrganism);

  function reset() {
    setDraft(emptyOrganism());
    setOpen(false);
  }


  const id = String(draft.id ?? "").trim();
  const name = String(draft.name ?? "").trim();
  const alreadyExists = organisms.some((o) => o.id === id);
  const canAdd = id !== "" && name !== "" && !alreadyExists;

  function handleAdd() {
    if (!canAdd) return;
    onAdd({ ...draft, id, name } as unknown as OrganismData);
    reset();
  }

  if (!open) {
    return (
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Add organism
      </Button>
    );
  }

  return (
    <Box
      sx={{
        border: "1px dashed",
        borderColor: "#778299",
        borderRadius: 2,
        p: 3,
        mb: 4,
        backgroundColor: "#f8fafc",
      }}
    >
      <Typography variant="subtitle1" sx={{ mb: 1 }}>
        New organism
      </Typography>
      
      <Box sx={{ mb: 2 }}>
        <OrganismImageUpload
          profileId={profileId}
          imageUrl={String(draft.texture ?? "")}
          onChange={(url) => setDraft((d) => ({ ...d, texture: url }))}
        />
      </Box>

      <DynamicForm
        schema={organismSchema}
        defaults={draft}
        organisms={organisms}
        onChange={setDraft}
      />

      {alreadyExists && (
        <Typography color="error" variant="body2" sx={{ mt: 1 }}>
          An organism with this ID already exists.
        </Typography>
      )}

      <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
        <Button variant="contained" disabled={!canAdd} onClick={handleAdd}>
          Add
        </Button>
        <Button color="inherit" onClick={reset}>
          Cancel
        </Button>
      </Stack>
    </Box>
  );
}