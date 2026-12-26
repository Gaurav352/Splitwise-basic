import { useState } from "react";
import { Mail, UserPlus } from "lucide-react";
import { Modal } from "./Modal.jsx";
import { Input } from "./Input.jsx";
import { Button } from "./Button.jsx";
import { groupService } from "../services/group.service.js";
import { inviteService } from "../services/invite.service.js";
import { useToastStore } from "../store/useToastStore.js";
import { getErrorMessage } from "../utils/format.js";

export function AddMemberModal({ isOpen, onClose, groupId, onAdded }) {
  const [mode, setMode] = useState("invite");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const toast = useToastStore();

  const handleClose = () => {
    setEmail("");
    setError("");
    setMode("invite");
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Enter a valid email address");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      if (mode === "invite") {
        const res = await inviteService.sendInvite(groupId, trimmed);
        toast.success(res.message || "Invitation sent");
        onAdded?.();
      } else {
        const group = await groupService.addMember(groupId, { email: trimmed });
        toast.success("Member added to group");
        onAdded?.(group);
      }
      handleClose();
    } catch (err) {
      const msg = getErrorMessage(
        err,
        mode === "invite" ? "Failed to send invite" : "Failed to add member"
      );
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
      title="Invite or add member"
      subtitle="Send an email invite (expires in 2 days) or add a registered user directly."
      size="sm"
    >
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
        <button
          type="button"
          onClick={() => {
            setMode("invite");
            setError("");
          }}
          className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            mode === "invite"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          Email invite
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("direct");
            setError("");
          }}
          className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            mode === "direct"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          Add directly
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="member-email"
          label="Email address"
          type="email"
          placeholder="friend@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
          required
        />
        {mode === "invite" && (
          <p className="text-xs text-slate-500">
            They will receive an email invitation and can accept it from their Invites page. Unaccepted invites are automatically deleted after 2 days.
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting
              ? mode === "invite"
                ? "Sending..."
                : "Adding..."
              : mode === "invite"
                ? "Send invite"
                : "Add member"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
