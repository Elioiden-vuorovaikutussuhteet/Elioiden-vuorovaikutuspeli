import { useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { z } from "zod";
import DynamicForm from "./DynamicForm";
import { type OrganismData } from "../game/data/organisms";
import { type OrganismsRelations } from "../game/data/relations";
import { type PopupText } from "../game/data/popupTexts";

type Schema = z.ZodObject<z.ZodRawShape>;

function buildDefaults(schema: Schema): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    if (field instanceof z.ZodNumber) out[key] = 0;
    else if (field instanceof z.ZodString) out[key] = "";
    else if (field instanceof z.ZodBoolean) out[key] = false;
    else if (field instanceof z.ZodArray) out[key] = [];
    else if (field instanceof z.ZodObject) out[key] = buildDefaults(field as Schema);
  }
  return out;
}

interface AddRelationFormProps {
  sourceId: string;
  organisms: OrganismData[];
  relations: OrganismsRelations[];
  relationSchema: Schema;
  popupTextSchema: Schema;
  onAdd: (relation: OrganismsRelations, popupText: PopupText | null) => void;
}

export default function AddRelationForm({
  sourceId,
  organisms,
  relations,
  relationSchema,
  popupTextSchema,
  onAdd,
}: AddRelationFormProps) {
  const [open, setOpen] = useState(false);

  function emptyRelation() {
    return { ...buildDefaults(relationSchema), mult: 1, source: sourceId, target: "" };
  }

  const [draftRelation, setDraftRelation] =
    useState<Record<string, unknown>>(emptyRelation);
  const [draftPopup, setDraftPopup] = useState<Record<string, unknown>>(() =>
    buildDefaults(popupTextSchema),
  );

  const target = String(draftRelation.target ?? "");
  const alreadyExists = relations.some(
    (r) => r.source === sourceId && r.target === target,
  );
  const canAdd = target !== "" && !alreadyExists;

  function reset() {
    setDraftRelation(emptyRelation());
    setDraftPopup(buildDefaults(popupTextSchema));
    setOpen(false);
  }

  function handleAdd() {
    if (!canAdd) return;

    const hasPopupContent = Object.values(draftPopup).some((v) =>
      typeof v === "string" ? v.trim() !== "" : Boolean(v),
    );

    onAdd(
      draftRelation as unknown as OrganismsRelations,
      hasPopupContent ? (draftPopup as unknown as PopupText) : null,
    );
    reset();
  }

  if (!open) {
    return (
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Add relation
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
        New relation
      </Typography>

      <DynamicForm
        schema={relationSchema}
        defaults={draftRelation}
        organisms={organisms}
        onChange={setDraftRelation}
      />

      {alreadyExists && (
        <Typography color="error" variant="body2" sx={{ mt: 1 }}>
          A relation to this organism already exists. Edit the existing one instead.
        </Typography>
      )}

      <Typography variant="subtitle1" sx={{ mt: 3 }}>
        Popup text (optional)
      </Typography>

      <DynamicForm
        schema={popupTextSchema}
        defaults={draftPopup}
        organisms={organisms}
        onChange={setDraftPopup}
      />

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