import { useState } from "react";
import { Modal } from "./Modal.jsx";
import { Input } from "./Input.jsx";
import { Button } from "./Button.jsx";
import { groupService } from "../services/group.service.js";
import { useToastStore } from "../store/useToastStore.js";
import { getErrorMessage } from "../utils/format.js";

export function CreateGroupModal({ isOpen, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const toast = useToastStore();

  const handleClose = () => {
    setName("");
    setDescription("");
    setError("");
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Group name must be at least 2 characters");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const group = await groupService.create({
        name: name.trim(),
        description: description.trim()
      });
      toast.success("Group created");
      onCreated?.(group);
      handleClose();
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to create group");
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create new group"
      subtitle="Organize shared expenses for a trip, home, or event."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="group-name"
          label="Group name"
          placeholder="e.g. Goa Trip 2026"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={error}
          required
        />
        <div className="space-y-1.5">
          <label
            htmlFor="group-description"
            className="block text-sm font-medium text-slate-700"
          >
            Description (optional)
          </label>
          <textarea
            id="group-description"
            rows={3}
            placeholder="Short note about this group"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating..." : "Create group"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
