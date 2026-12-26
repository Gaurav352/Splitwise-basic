import { useEffect, useState } from "react";
import { Modal } from "./Modal.jsx";
import { Input } from "./Input.jsx";
import { Button } from "./Button.jsx";
import { settlementService } from "../services/settlement.service.js";
import { useToastStore } from "../store/useToastStore.js";
import { formatCurrency, getErrorMessage } from "../utils/format.js";

export function SettleUpModal({ isOpen, onClose, groupId, suggestion, onSettled }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const toast = useToastStore();

  useEffect(() => {
    if (isOpen && suggestion) {
      setAmount(String(suggestion.amount));
      setNote("");
      setError("");
    }
  }, [isOpen, suggestion]);

  if (!suggestion) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError("Enter a valid positive amount");
      return;
    }
    if (numeric > suggestion.amount) {
      setError(`Amount cannot exceed ${formatCurrency(suggestion.amount)}`);
      return;
    }
    if (Math.abs(numeric * 100 - Math.round(numeric * 100)) > 1e-6) {
      setError("Amount cannot have more than 2 decimal places");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;

      await settlementService.create(groupId, {
        fromUser: suggestion.from.userId,
        toUser: suggestion.to.userId,
        amount: numeric,
        note: note.trim(),
        idempotencyKey
      });
      toast.success("Settlement recorded");
      onSettled?.();
      onClose();
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to record settlement");
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record settlement"
      subtitle={`${suggestion.from.name} paying ${suggestion.to.name}`}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Outstanding amount</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatCurrency(suggestion.amount)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Enter a smaller amount to record a partial payment.
          </p>
        </div>

        <Input
          id="settle-amount"
          label="Amount (₹)"
          type="number"
          step="0.01"
          min="0.01"
          max={suggestion.amount}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={error}
          required
        />

        <Input
          id="settle-note"
          label="Note (optional)"
          placeholder="e.g. Paid via UPI"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Recording..." : "Confirm payment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
