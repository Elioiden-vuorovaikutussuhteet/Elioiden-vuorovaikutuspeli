import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Stack,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import {
  saveConfigSection,
  deleteConfigSection,
} from "../../game/config/configApi";
import { loadConfigsFromServer } from "../../game/config/loadConfigs";
import OrganismEditor from "../OrganismEditor";
import {
  organisms as initialOrganisms,
  type OrganismData,
} from "../../game/data/organisms";
import {
  relations as initialRelations,
  type OrganismsRelations,
} from "../../game/data/relations";
import {
  popupTexts as initialPopupTexts,
  type PopupText,
  getInteractionId,
} from "../../game/data/popupTexts";
import AddOrganismForm from "../AddOrganismForm";
import { organismRegistry } from "../../game/data/organismRegistry";

interface OrganismConfig {
  organisms: OrganismData[];
  relations: OrganismsRelations[];
  popupTexts: Record<string, PopupText>;
}

interface OrganismsTabProps {
  profileId: string;
  isActive: boolean;
  readOnly?: boolean;
  initialData: unknown;
  onDirtyChange?: (dirty: boolean) => void;
  onOrganismsChange?: (organisms: OrganismData[]) => void;
  onEcosystemSaved?: (ecosystem: unknown) => void;
}

function defaultOrganismConfig(): OrganismConfig {
  return {
    organisms: structuredClone(initialOrganisms),
    relations: structuredClone(initialRelations),
    popupTexts: structuredClone(initialPopupTexts),
  };
}

function normalizeOrganismConfig(raw: unknown): OrganismConfig {
  if (!raw || typeof raw !== "object") return defaultOrganismConfig();
  const c = raw as Partial<OrganismConfig>;
  return {
    organisms: Array.isArray(c.organisms)
      ? structuredClone(c.organisms)
      : structuredClone(initialOrganisms),
    relations: Array.isArray(c.relations)
      ? structuredClone(c.relations)
      : structuredClone(initialRelations),
    popupTexts:
      c.popupTexts && typeof c.popupTexts === "object"
        ? structuredClone(c.popupTexts)
        : structuredClone(initialPopupTexts),
  };
}

function movePopupKey(
  popupTexts: Record<string, PopupText>,
  oldKey: string,
  newKey: string,
  overwrite: boolean,
) {
  if (
    oldKey !== newKey &&
    popupTexts[oldKey] &&
    (overwrite || !popupTexts[newKey])
  ) {
    popupTexts[newKey] = popupTexts[oldKey];
    delete popupTexts[oldKey];
  }
}

export default function OrganismsTab({
  profileId,
  isActive,
  readOnly = false,
  initialData,
  onDirtyChange,
  onOrganismsChange,
  onEcosystemSaved,
}: OrganismsTabProps) {
  const [config, setConfig] = useState(() =>
    normalizeOrganismConfig(initialData),
  );
  const [selectedId, setSelectedId] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    severity: "success" | "error";
    text: string;
  } | null>(null);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    onOrganismsChange?.(config.organisms);
  }, [config.organisms, onOrganismsChange]);
  const { organisms, relations, popupTexts } = config;
  const activeOrganismId = organisms.some((o) => o.id === selectedId)
    ? selectedId
    : (organisms[0]?.id ?? "");

  const organismSchema = organismRegistry.find(
      (item) => item.id === "organism",
    )!.schema;

  function update(updater: (prev: OrganismConfig) => OrganismConfig) {
    if (readOnly) return;
    setConfig(updater);
    setDirty(true);
  }

  function handleOrganismChange(originalId: string, updated: OrganismData) {
    update((prev) => {
      const nextOrganisms = prev.organisms.map((o) =>
        o.id === originalId ? updated : o,
      );
      if (originalId === updated.id) {
        return { ...prev, organisms: nextOrganisms };
      }

      const nextPopupTexts = { ...prev.popupTexts };
      const nextRelations = prev.relations.map((rel) => {
        const nextRel = {
          ...rel,
          source: rel.source === originalId ? updated.id : rel.source,
          target: rel.target === originalId ? updated.id : rel.target,
        };
        movePopupKey(
          nextPopupTexts,
          getInteractionId(rel.source, rel.target),
          getInteractionId(nextRel.source, nextRel.target),
          true,
        );
        return nextRel;
      });

      return {
        organisms: nextOrganisms,
        relations: nextRelations,
        popupTexts: nextPopupTexts,
      };
    });

    if (!readOnly && originalId !== updated.id) setSelectedId(updated.id);
  }

  function handleAddOrganism(organism: OrganismData) {
    update((prev) => ({
      ...prev,
      organisms: [...prev.organisms, organism],
    }));
    setSelectedId(organism.id);
  }

  function handleRelationChange(index: number, updated: OrganismsRelations) {
    update((prev) => {
      const prevRel = prev.relations[index];
      const nextPopupTexts = { ...prev.popupTexts };
      if (prevRel) {
        movePopupKey(
          nextPopupTexts,
          getInteractionId(prevRel.source, prevRel.target),
          getInteractionId(updated.source, updated.target),
          false,
        );
      }
      return {
        ...prev,
        relations: prev.relations.map((r, i) => (i === index ? updated : r)),
        popupTexts: nextPopupTexts,
      };
    });
  }

  function handleAddRelation(
    relation: OrganismsRelations,
    popupText: PopupText | null,
  ) {
    update((prev) => {
      const interactionId = getInteractionId(relation.source, relation.target);
      return {
        ...prev,
        relations: [...prev.relations, relation],
        popupTexts: popupText
          ? { ...prev.popupTexts, [interactionId]: popupText }
          : prev.popupTexts,
      };
    });
  }

  async function handleSave() {
    if (readOnly) return;
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await saveConfigSection(
        profileId,
        "ecosystem",
        { organisms, relations, popupTexts },
        false,
      );
      if (isActive) await loadConfigsFromServer(profileId);
      const normalized = normalizeOrganismConfig(saved);
      setConfig(normalized);
      onEcosystemSaved?.(normalized);
      setDirty(false);
      setFeedback({
        severity: "success",
        text: "Organisms saved to database.",
      });
    } catch (err) {
      setFeedback({
        severity: "error",
        text: err instanceof Error ? err.message : "Failed to save organisms.",
      });
    } finally {
      setSaving(false);
    }
  }

  const [formVersion, setFormVersion] = useState(0);
  function handleDelete(id: string) {
    update((prev) => {
      const isLinked = (r: OrganismsRelations) =>
        r.source === id || r.target === id;

      const nextPopupTexts = { ...prev.popupTexts };
      for (const rel of prev.relations.filter(isLinked)) {
        delete nextPopupTexts[getInteractionId(rel.source, rel.target)];
      }

      return {
        organisms: prev.organisms.filter((o) => o.id !== id),
        relations: prev.relations.filter((r) => !isLinked(r)),
        popupTexts: nextPopupTexts,
      };
    });
    setSelectedId("");
    setFormVersion((v) => v + 1);
  }

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  function handleConfirmDelete() {
    if (!deleteConfirmId) return;

    handleDelete(deleteConfirmId);
    setDeleteConfirmId(null);
  }

  function handleCancelDelete() {
    setDeleteConfirmId(null);
  }

  async function handleReset() {
    if (readOnly) return;
    setSaving(true);
    setFeedback(null);
    try {
      const reset = await deleteConfigSection(profileId, "ecosystem", false);
      if (isActive) await loadConfigsFromServer(profileId);
      const normalized = normalizeOrganismConfig(reset);
      setConfig(normalized);
      onEcosystemSaved?.(normalized);
      setFormVersion((v) => v + 1);
      setSelectedId(normalized.organisms[0]?.id ?? "");
      setDirty(false);
      setFeedback({
        severity: "success",
        text: "Organisms reset to default values.",
      });
    } catch (err) {
      setFeedback({
        severity: "error",
        text: err instanceof Error ? err.message : "Failed to reset organisms.",
      });
    } finally {
      setSaving(false);
    }
  }

  function handleDeleteRelation(index: number) {
    update((prev) => {
      const rel = prev.relations[index];
      if (!rel) return prev;

      const interactionId = getInteractionId(rel.source, rel.target);
      const nextRelations = prev.relations.filter((_, i) => i !== index);

      const stillUsed = nextRelations.some(
        (r) => getInteractionId(r.source, r.target) === interactionId,
      );
      const nextPopupTexts = { ...prev.popupTexts };
      if (!stillUsed) delete nextPopupTexts[interactionId];

      return {
        ...prev,
        relations: nextRelations,
        popupTexts: nextPopupTexts,
      };
    });
    setFormVersion((v) => v + 1);
  }

  const [deleteRelationIndex, setDeleteRelationIndex] = useState<number | null>(
    null,
  );

  const relationToDelete =
    deleteRelationIndex !== null ? relations[deleteRelationIndex] : undefined;

  function handleConfirmDeleteRelation() {
    if (deleteRelationIndex === null) return;

    handleDeleteRelation(deleteRelationIndex);
    setDeleteRelationIndex(null);
  }

  function handleCancelDeleteRelation() {
    setDeleteRelationIndex(null);
  }

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h5" sx={{ mb: 2 }}>
        Organism Editor
      </Typography>

      <Box sx={{ mt: 2 }}>
        <Typography sx={{ mb: 1 }}>Select organism:</Typography>
        <select
          value={activeOrganismId}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {organisms.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Box>

      {!readOnly && (
        <Box sx={{ mt: 2 }}>
          <AddOrganismForm
            profileId={profileId}
            organisms={organisms}
            organismSchema={organismSchema}
            onAdd={handleAddOrganism}
          />
        </Box>
      )}

      <Box
        ref={(el: HTMLDivElement | null) => {
          if (el) el.inert = readOnly;
        }}
        sx={readOnly ? { opacity: 0.65, pointerEvents: "none" } : undefined}
      >
        <OrganismEditor
          profileId={profileId}
          readOnly={readOnly}
          organisms={organisms}
          relations={relations}
          popupTexts={popupTexts}
          selectedOrganismId={activeOrganismId}
          onOrganismChange={handleOrganismChange}
          onRelationChange={handleRelationChange}
          onPopupTextChange={(interactionId, updatedPopupText) =>
            update((prev) => ({
              ...prev,
              popupTexts: {
                ...prev.popupTexts,
                [interactionId]: updatedPopupText,
              },
            }))
          }
          onDeleteOrganism={(id) => setDeleteConfirmId(id)}
          onDeleteRelation={(index) => setDeleteRelationIndex(index)}
          onAddRelation={handleAddRelation}
          formVersion={formVersion}
        />
      </Box>

      {!readOnly && (
        <Stack direction="row" spacing={2} sx={{ alignItems: "center", mt: 3 }}>
          <Button
            variant="contained"
            disabled={!dirty || saving}
            onClick={handleSave}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
          <Button
            variant="outlined"
            color="secondary"
            disabled={saving}
            onClick={handleReset}
          >
            Reset to Defaults
          </Button>
        </Stack>
      )}

      {feedback && (
        <Alert
          severity={feedback.severity}
          sx={{ mt: 2, maxWidth: 480 }}
          onClose={() => setFeedback(null)}
        >
          {feedback.text}
        </Alert>
      )}
      <Dialog open={deleteConfirmId !== null} onClose={handleCancelDelete}>
        <DialogTitle>Delete organism?</DialogTitle>

        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete this organism? This will also delete
            all its associated relations and popup texts. This action cannot be
            undone.
          </DialogContentText>
        </DialogContent>

        <DialogActions>
          <Button onClick={handleCancelDelete} color="inherit">
            Cancel
          </Button>

          <Button
            onClick={handleConfirmDelete}
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={relationToDelete !== undefined}
        onClose={handleCancelDeleteRelation}
      >
        <DialogTitle>Delete relation?</DialogTitle>

        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the relation{" "}
            <strong>
              {organisms.find((o) => o.id === relationToDelete?.source)?.name ??
                relationToDelete?.source}
              {" → "}
              {organisms.find((o) => o.id === relationToDelete?.target)?.name ??
                relationToDelete?.target}
            </strong>
            ? This will also delete its popup text. This action cannot be
            undone.
          </DialogContentText>
        </DialogContent>

        <DialogActions>
          <Button onClick={handleCancelDeleteRelation} color="inherit">
            Cancel
          </Button>

          <Button
            onClick={handleConfirmDeleteRelation}
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
