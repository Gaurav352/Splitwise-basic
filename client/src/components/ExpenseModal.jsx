import { useEffect, useMemo, useState } from "react";
import { Modal } from "./Modal.jsx";
import { Input } from "./Input.jsx";
import { Button } from "./Button.jsx";
import { EXPENSE_CATEGORIES, SPLIT_TYPES } from "../utils/constants.js";
import { expenseService } from "../services/expense.service.js";
import { useToastStore } from "../store/useToastStore.js";
import { formatCurrency, getErrorMessage } from "../utils/format.js";

function computePreview(amountNum, splitType, members, selectedIds, values) {
  const result = {};
  if (!Number.isFinite(amountNum) || amountNum <= 0 || selectedIds.length === 0) {
    return { shares: result, error: "" };
  }

  const totalPaise = Math.round(amountNum * 100);

  if (splitType === "EQUAL") {
    const base = Math.floor(totalPaise / selectedIds.length);
    const rem = totalPaise - base * selectedIds.length;
    selectedIds.forEach((id, idx) => {
      result[id] = (base + (idx < rem ? 1 : 0)) / 100;
    });
    return { shares: result, error: "" };
  }

  if (splitType === "EXACT") {
    let sumPaise = 0;
    for (const id of selectedIds) {
      const val = Number(values[id] || 0);
      if (!Number.isFinite(val) || val < 0) {
        return { shares: result, error: "Exact amounts must be non-negative numbers" };
      }
      const p = Math.round(val * 100);
      result[id] = p / 100;
      sumPaise += p;
    }
    const diff = totalPaise - sumPaise;
    if (diff !== 0) {
      return {
        shares: result,
        error: `Remaining to assign: ${formatCurrency(diff / 100)}`
      };
    }
    return { shares: result, error: "" };
  }

  if (splitType === "PERCENTAGE") {
    let sumPct = 0;
    const weights = selectedIds.map((id) => {
      const val = Number(values[id] || 0);
      sumPct += val;
      return val;
    });
    if (Math.abs(sumPct - 100) > 0.01) {
      return {
        shares: result,
        error: `Percentages sum to ${sumPct.toFixed(2)}% (must equal 100%)`
      };
    }
    const raw = weights.map((w, idx) => {
      const exact = (totalPaise * w) / sumPct;
      const base = Math.floor(exact);
      return { id: selectedIds[idx], base, rem: exact - base };
    });
    let leftover = totalPaise - raw.reduce((s, x) => s + x.base, 0);
    const sorted = [...raw].sort((a, b) => b.rem - a.rem);
    for (let i = 0; i < leftover; i += 1) {
      sorted[i].base += 1;
    }
    raw.forEach((x) => {
      result[x.id] = x.base / 100;
    });
    return { shares: result, error: "" };
  }

  if (splitType === "SHARES") {
    const weights = selectedIds.map((id) => Number(values[id] || 0));
    if (weights.some((w) => !Number.isFinite(w) || w <= 0)) {
      return { shares: result, error: "Each participant needs positive shares" };
    }
    const totalWeight = weights.reduce((s, w) => s + w, 0);
    const raw = weights.map((w, idx) => {
      const exact = (totalPaise * w) / totalWeight;
      const base = Math.floor(exact);
      return { id: selectedIds[idx], base, rem: exact - base };
    });
    let leftover = totalPaise - raw.reduce((s, x) => s + x.base, 0);
    const sorted = [...raw].sort((a, b) => b.rem - a.rem);
    for (let i = 0; i < leftover; i += 1) {
      sorted[i].base += 1;
    }
    raw.forEach((x) => {
      result[x.id] = x.base / 100;
    });
    return { shares: result, error: "" };
  }

  return { shares: result, error: "" };
}

export function ExpenseModal({
  isOpen,
  onClose,
  groupId,
  members = [],
  currentUserId,
  initialExpense = null,
  onSaved
}) {
  const isEditing = Boolean(initialExpense);
  const toast = useToastStore();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("FOOD");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [splitType, setSplitType] = useState("EQUAL");
  const [selectedIds, setSelectedIds] = useState([]);
  const [splitValues, setSplitValues] = useState({});
  const [expenseDate, setExpenseDate] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    if (initialExpense) {
      setTitle(initialExpense.title || "");
      setDescription(initialExpense.description || "");
      setCategory(initialExpense.category || "OTHER");
      setAmount(String(initialExpense.amount || ""));
      setPaidBy(String(initialExpense.paidBy?._id || initialExpense.paidBy || ""));
      setSplitType(initialExpense.splitType || "EQUAL");
      setExpenseDate(
        initialExpense.expenseDate
          ? new Date(initialExpense.expenseDate).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10)
      );

      const ids = initialExpense.splits.map((s) => String(s.user?._id || s.user));
      const vals = {};
      initialExpense.splits.forEach((s) => {
        const uid = String(s.user?._id || s.user);
        if (initialExpense.splitType === "EXACT") vals[uid] = String(s.share);
        else if (initialExpense.splitType === "PERCENTAGE")
          vals[uid] = String(s.percentage ?? "");
        else if (initialExpense.splitType === "SHARES")
          vals[uid] = String(s.shares ?? 1);
      });
      setSelectedIds(ids);
      setSplitValues(vals);
    } else {
      const allIds = members.map((m) => String(m._id));
      const defaultPayer = allIds.includes(String(currentUserId))
        ? String(currentUserId)
        : allIds[0] || "";
      setTitle("");
      setDescription("");
      setCategory("FOOD");
      setAmount("");
      setPaidBy(defaultPayer);
      setSplitType("EQUAL");
      setSelectedIds(allIds);
      const defaults = {};
      allIds.forEach((id) => {
        defaults[id] = "1";
      });
      setSplitValues(defaults);
      setExpenseDate(new Date().toISOString().slice(0, 10));
    }
  }, [isOpen, initialExpense, members, currentUserId]);

  const handleSplitTypeChange = (nextType) => {
    setSplitType(nextType);
    const updated = {};
    selectedIds.forEach((id, idx) => {
      if (nextType === "PERCENTAGE") {
        const base = Math.floor(100 / selectedIds.length);
        const rem = 100 - base * selectedIds.length;
        updated[id] = String(base + (idx === 0 ? rem : 0));
      } else if (nextType === "SHARES") {
        updated[id] = "1";
      } else if (nextType === "EXACT") {
        const amountNum = Number(amount || 0);
        if (amountNum > 0) {
          const share = (amountNum / selectedIds.length).toFixed(2);
          updated[id] = share;
        } else {
          updated[id] = "";
        }
      }
    });
    setSplitValues(updated);
  };

  const toggleParticipant = (userId) => {
    setSelectedIds((prev) => {
      if (prev.includes(userId)) {
        return prev.filter((id) => id !== userId);
      }
      if (splitType === "SHARES") {
        setSplitValues((vals) => ({
          ...vals,
          [userId]: vals[userId] || "1"
        }));
      } else if (splitValues[userId] === undefined) {
        setSplitValues((vals) => ({ ...vals, [userId]: "" }));
      }
      return [...prev, userId];
    });
  };

  const amountNum = Number(amount);
  const preview = useMemo(
    () => computePreview(amountNum, splitType, members, selectedIds, splitValues),
    [amountNum, splitType, members, selectedIds, splitValues]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Expense title is required");
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError("Enter a valid positive amount");
      return;
    }
    if (!paidBy) {
      setError("Select who paid for this expense");
      return;
    }
    if (selectedIds.length === 0) {
      setError("Select at least one participant");
      return;
    }
    if (preview.error) {
      setError(preview.error);
      return;
    }

    const splits = selectedIds.map((userId) => {
      if (splitType === "EQUAL") return { userId };
      if (splitType === "EXACT")
        return { userId, amount: Number(splitValues[userId] || 0) };
      if (splitType === "PERCENTAGE")
        return { userId, percentage: Number(splitValues[userId] || 0) };
      return { userId, shares: Number(splitValues[userId] || 1) };
    });

    const payload = {
      title: title.trim(),
      description: description.trim(),
      category,
      amount: amountNum,
      paidBy,
      splitType,
      splits,
      expenseDate: expenseDate
        ? new Date(`${expenseDate}T12:00:00.000Z`).toISOString()
        : undefined
    };

    setSubmitting(true);
    setError("");
    try {
      if (isEditing) {
        await expenseService.update(groupId, initialExpense._id, payload);
        toast.success("Expense updated");
      } else {
        await expenseService.create(groupId, payload);
        toast.success("Expense added");
      }
      onSaved?.();
      onClose();
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to save expense");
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
      title={isEditing ? "Edit expense" : "Add expense"}
      subtitle="Choose how this expense should be split among group members."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="expense-title"
            label="Title"
            placeholder="e.g. Dinner at Olive"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Input
            id="expense-amount"
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="expense-category"
              className="block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="expense-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="expense-paidby"
              className="block text-sm font-medium text-slate-700"
            >
              Paid by
            </label>
            <select
              id="expense-paidby"
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              {members.map((member) => (
                <option key={member._id} value={member._id}>
                  {member.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            id="expense-date"
            label="Date"
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
          />
        </div>

        <Input
          id="expense-description"
          label="Description (optional)"
          placeholder="Add notes or details"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Split method</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SPLIT_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => handleSplitTypeChange(type.value)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  splitType === type.value
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-700">
              Participants ({selectedIds.length})
            </p>
            {preview.error && (
              <p className="text-xs font-medium text-red-600">{preview.error}</p>
            )}
          </div>
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {members.map((member) => {
              const id = String(member._id);
              const checked = selectedIds.includes(id);
              const shareAmount = preview.shares[id];
              return (
                <div
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"
                >
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleParticipant(id)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span className="font-medium text-slate-900">{member.name}</span>
                  </label>

                  {checked && (
                    <div className="flex items-center gap-3">
                      {splitType !== "EQUAL" && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step={splitType === "SHARES" ? "1" : "0.01"}
                            min="0"
                            value={splitValues[id] ?? ""}
                            onChange={(e) =>
                              setSplitValues((prev) => ({
                                ...prev,
                                [id]: e.target.value
                              }))
                            }
                            className="w-24 rounded-md border border-slate-200 px-2 py-1 text-right text-xs tabular-nums focus:border-brand-600 focus:outline-none"
                          />
                          <span className="w-8 text-xs text-slate-500">
                            {splitType === "EXACT"
                              ? "₹"
                              : splitType === "PERCENTAGE"
                                ? "%"
                                : "sh"}
                          </span>
                        </div>
                      )}
                      <span className="w-24 text-right text-xs font-semibold text-slate-700 tabular-nums">
                        {shareAmount !== undefined ? formatCurrency(shareAmount) : "-"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting
              ? isEditing
                ? "Updating..."
                : "Adding..."
              : isEditing
                ? "Save changes"
                : "Add expense"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
