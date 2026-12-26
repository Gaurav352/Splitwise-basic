import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  UserMinus,
  UserPlus,
  Users
} from "lucide-react";
import { groupService } from "../services/group.service.js";
import { expenseService } from "../services/expense.service.js";
import { balanceService } from "../services/balance.service.js";
import { settlementService } from "../services/settlement.service.js";
import { analyticsService } from "../services/analytics.service.js";
import { inviteService } from "../services/invite.service.js";
import { useAuthStore } from "../store/useAuthStore.js";
import { useToastStore } from "../store/useToastStore.js";
import { Button } from "../components/Button.jsx";
import { Badge } from "../components/Badge.jsx";
import { StatCard } from "../components/StatCard.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { ErrorState } from "../components/ErrorState.jsx";
import { ExpenseModal } from "../components/ExpenseModal.jsx";
import { AddMemberModal } from "../components/AddMemberModal.jsx";
import { SettleUpModal } from "../components/SettleUpModal.jsx";
import { EXPENSE_CATEGORIES } from "../utils/constants.js";
import {
  formatCurrency,
  formatDate,
  getCategoryLabel,
  getErrorMessage,
  getInitials
} from "../utils/format.js";

export function GroupDetailsPage() {
  const { groupId } = useParams();
  const user = useAuthStore((s) => s.user);
  const toast = useToastStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("expenses");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [myBalance, setMyBalance] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [pendingInvites, setPendingInvites] = useState([]);
  const [totalExpenses, setTotalExpenses] = useState(0);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState(null);

  const loadGroupData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [groupData, expenseList, balanceData, suggestionData, settlementList, analytics, inviteList] =
        await Promise.all([
          groupService.getById(groupId),
          expenseService.getByGroup(groupId),
          balanceService.getGroupBalances(groupId),
          balanceService.getGroupSuggestions(groupId),
          settlementService.getByGroup(groupId),
          analyticsService.getGroupAnalytics(groupId),
          inviteService.getGroupInvites(groupId)
        ]);

      setGroup(groupData.group);
      setExpenses(expenseList);
      setBalances(balanceData.balances);
      setMyBalance(balanceData.myBalance);
      setSuggestions(suggestionData.simplifiedTransactions);
      setSettlements(settlementList);
      setPendingInvites(inviteList);
      setTotalExpenses(analytics.totalExpenses);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load group details"));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadGroupData();
  }, [loadGroupData]);

  const filteredExpenses = useMemo(() => {
    if (!categoryFilter) return expenses;
    return expenses.filter((e) => e.category === categoryFilter);
  }, [expenses, categoryFilter]);

  const activityFeed = useMemo(() => {
    const items = [
      ...expenses.map((e) => ({
        id: `exp-${e._id}`,
        type: "EXPENSE",
        date: e.expenseDate || e.createdAt,
        title: `${e.paidBy?.name || "Member"} added "${e.title}"`,
        subtitle: `${getCategoryLabel(e.category)} · ${e.splitType} split`,
        amount: e.amount
      })),
      ...settlements.map((s) => ({
        id: `set-${s._id}`,
        type: "SETTLEMENT",
        date: s.settledAt || s.createdAt,
        title: `${s.fromUser?.name || "Member"} paid ${s.toUser?.name || "Member"}`,
        subtitle: s.note || "Settlement recorded",
        amount: s.amount
      }))
    ];
    return items.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [expenses, settlements]);

  const handleDeleteExpense = async (expenseId) => {
    if (!window.confirm("Delete this expense? Balances will recalculate automatically.")) {
      return;
    }
    try {
      await expenseService.remove(groupId, expenseId);
      toast.success("Expense deleted");
      loadGroupData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete expense"));
    }
  };

  const handleRemoveMember = async (member) => {
    if (!window.confirm(`Remove ${member.name} from this group?`)) return;
    try {
      await groupService.removeMember(groupId, member._id);
      toast.success(`${member.name} removed`);
      loadGroupData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to remove member"));
    }
  };

  const handleCancelInvite = async (invite) => {
    try {
      await inviteService.cancelInvite(groupId, invite._id);
      toast.success("Invitation cancelled");
      setPendingInvites((prev) => prev.filter((item) => item._id !== invite._id));
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to cancel invite"));
    }
  };

  if (loading) return <LoadingState label="Loading group..." />;
  if (error) return <ErrorState message={error} onRetry={loadGroupData} />;
  if (!group) return null;

  const myBalValue = myBalance?.balance || 0;
  const myBalColor =
    myBalValue > 0 ? "text-brand-700" : myBalValue < 0 ? "text-red-600" : "text-slate-900";

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to="/groups"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to groups
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {group.name}
            </h1>
            {group.description && (
              <p className="mt-0.5 text-sm text-slate-500">{group.description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setAddMemberOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Add member
            </Button>
            <Button
              onClick={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add expense
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total spending"
          value={formatCurrency(totalExpenses)}
          icon={Receipt}
        />
        <StatCard
          label="Your balance"
          value={
            myBalValue > 0
              ? `+${formatCurrency(myBalValue)}`
              : formatCurrency(myBalValue)
          }
          hint={
            myBalValue > 0
              ? "You should receive"
              : myBalValue < 0
                ? "You owe"
                : "Settled"
          }
          valueColor={myBalColor}
        />
        <StatCard label="Expenses" value={expenses.length} />
        <StatCard label="Members" value={group.members.length} icon={Users} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
            <div className="flex gap-1">
              {[
                { key: "expenses", label: "Expenses" },
                { key: "balances", label: "Balances & Settle" },
                { key: "activity", label: "Activity" }
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeTab === tab.key
                      ? "border-brand-600 text-brand-700"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === "expenses" && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="mb-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-brand-600 focus:outline-none"
              >
                <option value="">All categories</option>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {activeTab === "expenses" && (
            <>
              {filteredExpenses.length === 0 ? (
                <EmptyState
                  icon={Receipt}
                  title="No expenses found"
                  description="Add a shared expense to automatically calculate member balances."
                  action={
                    <Button
                      onClick={() => {
                        setEditingExpense(null);
                        setExpenseModalOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Add expense
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {filteredExpenses.map((expense) => (
                    <div
                      key={expense._id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {expense.title}
                          </p>
                          <Badge>{getCategoryLabel(expense.category)}</Badge>
                          <Badge tone="neutral">{expense.splitType}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Paid by <span className="font-medium text-slate-700">{expense.paidBy?.name}</span> ·{" "}
                          {expense.splits.length} participants ·{" "}
                          {formatDate(expense.expenseDate)}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <p className="text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(expense.amount)}
                        </p>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Edit expense"
                            onClick={() => {
                              setEditingExpense(expense);
                              setExpenseModalOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Delete expense"
                            onClick={() => handleDeleteExpense(expense._id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === "balances" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Simplified settlement plan
                  </h3>
                  <p className="text-xs text-slate-500">
                    Calculated automatically by the backend greedy algorithm.
                  </p>
                </div>
                {suggestions.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-brand-700 font-medium">
                    Everyone in this group is settled up.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {suggestions.map((tx, idx) => (
                      <div
                        key={`${tx.from.userId}-${tx.to.userId}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="flex items-center gap-2 text-sm text-slate-800">
                          <span className="font-semibold">{tx.from.name}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                          <span className="font-semibold">{tx.to.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(tx.amount)}
                          </span>
                          <Button
                            size="sm"
                            onClick={() => setSelectedSuggestion(tx)}
                          >
                            Settle Up
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Individual net balances
                  </h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {balances.map((entry) => (
                    <div
                      key={entry.userId}
                      className="flex items-center justify-between px-5 py-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                          {getInitials(entry.name)}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {entry.name}
                          </p>
                          <p className="text-xs text-slate-500">{entry.email}</p>
                        </div>
                      </div>
                      <Badge
                        tone={
                          entry.balance > 0
                            ? "green"
                            : entry.balance < 0
                              ? "red"
                              : "neutral"
                        }
                      >
                        {entry.balance > 0
                          ? `Gets ${formatCurrency(entry.balance)}`
                          : entry.balance < 0
                            ? `Owes ${formatCurrency(Math.abs(entry.balance))}`
                            : "Settled"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "activity" && (
            <>
              {activityFeed.length === 0 ? (
                <EmptyState
                  title="No activity yet"
                  description="Expenses and settlements recorded in this group will appear here."
                />
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {activityFeed.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.subtitle} · {formatDate(item.date)}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          item.type === "SETTLEMENT"
                            ? "text-brand-700"
                            : "text-slate-900"
                        }`}
                      >
                        {formatCurrency(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Members ({group.members.length})
              </h2>
              <button
                type="button"
                onClick={() => setAddMemberOpen(true)}
                className="text-xs font-medium text-brand-700 hover:underline"
              >
                + Add
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {group.members.map((member) => (
                <div
                  key={member._id}
                  className="flex items-center justify-between gap-2 px-5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                      {getInitials(member.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {member.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {member.email}
                      </p>
                    </div>
                  </div>
                  {group.members.length > 1 && (
                    <button
                      type="button"
                      title="Remove member"
                      onClick={() => handleRemoveMember(member)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {pendingInvites.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Pending invites ({pendingInvites.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {pendingInvites.map((invite) => (
                  <div
                    key={invite._id}
                    className="flex items-center justify-between gap-2 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {invite.email}
                      </p>
                      <p className="text-xs text-slate-500">
                        Expires {formatDate(invite.expiresAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCancelInvite(invite)}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ExpenseModal
        isOpen={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        groupId={groupId}
        members={group.members}
        currentUserId={user?.id}
        initialExpense={editingExpense}
        onSaved={loadGroupData}
      />

      <AddMemberModal
        isOpen={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        groupId={groupId}
        onAdded={loadGroupData}
      />

      <SettleUpModal
        isOpen={Boolean(selectedSuggestion)}
        onClose={() => setSelectedSuggestion(null)}
        groupId={groupId}
        suggestion={selectedSuggestion}
        onSettled={loadGroupData}
      />
    </div>
  );
}
