import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Scale
} from "lucide-react";
import { balanceService } from "../services/balance.service.js";
import { settlementService } from "../services/settlement.service.js";
import { useAuthStore } from "../store/useAuthStore.js";
import { StatCard } from "../components/StatCard.jsx";
import { Button } from "../components/Button.jsx";
import { Badge } from "../components/Badge.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { ErrorState } from "../components/ErrorState.jsx";
import { SettleUpModal } from "../components/SettleUpModal.jsx";
import { formatCurrency, formatDate, getErrorMessage } from "../utils/format.js";

export function SettlementsPage() {
  const user = useAuthStore((s) => s.user);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [activeSettlement, setActiveSettlement] = useState(null);

  const loadSettlements = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const suggestions = await balanceService.getMySuggestions();
      setData(suggestions);

      if (suggestions.groups.length > 0) {
        const allHistory = await Promise.all(
          suggestions.groups.map((g) =>
            settlementService.getByGroup(g.groupId).then((items) =>
              items.map((item) => ({
                ...item,
                groupName: g.groupName,
                groupId: g.groupId
              }))
            )
          )
        );
        setHistory(
          allHistory
            .flat()
            .sort(
              (a, b) =>
                new Date(b.settledAt || b.createdAt) -
                new Date(a.settledAt || a.createdAt)
            )
        );
      } else {
        setHistory([]);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load settlement suggestions"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettlements();
  }, [loadSettlements]);

  if (loading) return <LoadingState label="Calculating simplified settlements..." />;
  if (error) return <ErrorState message={error} onRetry={loadSettlements} />;
  if (!data) return null;

  const { overall, groups } = data;
  const groupsWithPending = groups.filter(
    (g) => g.simplifiedTransactions.length > 0
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Balances &amp; Settlements
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Minimum practical payments calculated automatically by the backend debt simplification engine.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total you owe"
          value={formatCurrency(overall.totalToPay)}
          icon={ArrowUpRight}
          valueColor={overall.totalToPay > 0 ? "text-red-600" : "text-slate-900"}
        />
        <StatCard
          label="Total owed to you"
          value={formatCurrency(overall.totalToReceive)}
          icon={ArrowDownLeft}
          valueColor={overall.totalToReceive > 0 ? "text-brand-700" : "text-slate-900"}
        />
        <StatCard
          label="Overall net balance"
          value={
            overall.netBalance > 0
              ? `+${formatCurrency(overall.netBalance)}`
              : formatCurrency(overall.netBalance)
          }
          hint={
            overall.isSettled
              ? "You are completely settled"
              : overall.netBalance > 0
                ? "Net creditor"
                : "Net debtor"
          }
          icon={Scale}
          valueColor={
            overall.netBalance > 0
              ? "text-brand-700"
              : overall.netBalance < 0
                ? "text-red-600"
                : "text-slate-900"
          }
        />
      </div>

      {overall.isSettled && groupsWithPending.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All settled up"
          description="You have no pending payments or receivables across any of your groups."
        />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const { mySummary, simplifiedTransactions } = group;
            if (simplifiedTransactions.length === 0 && mySummary.isSettled) {
              return null;
            }
            return (
              <div
                key={group.groupId}
                className="rounded-xl border border-slate-200 bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                  <div>
                    <Link
                      to={`/groups/${group.groupId}`}
                      className="text-sm font-semibold text-slate-900 hover:text-brand-700"
                    >
                      {group.groupName}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {simplifiedTransactions.length} simplified{" "}
                      {simplifiedTransactions.length === 1
                        ? "transaction"
                        : "transactions"}
                    </p>
                  </div>
                  <Badge
                    tone={
                      mySummary.isSettled
                        ? "neutral"
                        : mySummary.netBalance > 0
                          ? "green"
                          : "red"
                    }
                  >
                    {mySummary.isSettled
                      ? "Settled"
                      : mySummary.netBalance > 0
                        ? `You receive ${formatCurrency(mySummary.netBalance)}`
                        : `You pay ${formatCurrency(Math.abs(mySummary.netBalance))}`}
                  </Badge>
                </div>

                <div className="divide-y divide-slate-100">
                  {simplifiedTransactions.map((tx, idx) => {
                    const iAmPayer = tx.from.userId === String(user?.id);
                    const iAmReceiver = tx.to.userId === String(user?.id);

                    const label = iAmPayer
                      ? `You need to pay ${tx.to.name}`
                      : iAmReceiver
                        ? `${tx.from.name} needs to pay you`
                        : `${tx.from.name} needs to pay ${tx.to.name}`;

                    return (
                      <div
                        key={`${tx.from.userId}-${tx.to.userId}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="flex items-center gap-2.5 text-sm">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              iAmPayer
                                ? "bg-red-500"
                                : iAmReceiver
                                  ? "bg-brand-600"
                                  : "bg-slate-400"
                            }`}
                          />
                          <span className="font-medium text-slate-900">{label}</span>
                          <span className="hidden items-center gap-1 text-xs text-slate-400 sm:inline-flex">
                            ({tx.from.name}
                            <ArrowRight className="h-3 w-3" />
                            {tx.to.name})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`text-sm font-semibold tabular-nums ${
                              iAmPayer
                                ? "text-red-600"
                                : iAmReceiver
                                  ? "text-brand-700"
                                  : "text-slate-900"
                            }`}
                          >
                            {formatCurrency(tx.amount)}
                          </span>
                          <Button
                            size="sm"
                            onClick={() =>
                              setActiveSettlement({
                                groupId: group.groupId,
                                suggestion: tx
                              })
                            }
                          >
                            Settle Up
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Settlement history
          </h2>
        </div>
        {history.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">
            No settlements have been recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Group</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Note</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500">
                      {formatDate(item.settledAt)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs font-medium text-slate-700">
                      {item.groupName}
                    </td>
                    <td className="px-5 py-3 text-slate-900">
                      <span className="font-medium">{item.fromUser?.name}</span> paid{" "}
                      <span className="font-medium">{item.toUser?.name}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {item.note || "-"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-brand-700 tabular-nums">
                      {formatCurrency(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SettleUpModal
        isOpen={Boolean(activeSettlement)}
        onClose={() => setActiveSettlement(null)}
        groupId={activeSettlement?.groupId}
        suggestion={activeSettlement?.suggestion}
        onSettled={loadSettlements}
      />
    </div>
  );
}
