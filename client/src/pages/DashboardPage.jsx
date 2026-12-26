import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Receipt,
  Scale,
  Users,
  Wallet
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { groupService } from "../services/group.service.js";
import { balanceService } from "../services/balance.service.js";
import { expenseService } from "../services/expense.service.js";
import { settlementService } from "../services/settlement.service.js";
import { analyticsService } from "../services/analytics.service.js";
import { useAuthStore } from "../store/useAuthStore.js";
import { StatCard } from "../components/StatCard.jsx";
import { Button } from "../components/Button.jsx";
import { Badge } from "../components/Badge.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { ErrorState } from "../components/ErrorState.jsx";
import { CreateGroupModal } from "../components/CreateGroupModal.jsx";
import { CATEGORY_COLORS } from "../utils/constants.js";
import {
  formatCurrency,
  formatDate,
  formatMonth,
  getCategoryLabel,
  getErrorMessage
} from "../utils/format.js";

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const [groups, setGroups] = useState([]);
  const [overall, setOverall] = useState({
    totalToPay: 0,
    totalToReceive: 0,
    netBalance: 0,
    isSettled: true
  });
  const [totalGroupExpenses, setTotalGroupExpenses] = useState(0);
  const [recentExpenses, setRecentExpenses] = useState([]);
  const [recentSettlements, setRecentSettlements] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [groupList, mySuggestions] = await Promise.all([
        groupService.getAll(),
        balanceService.getMySuggestions()
      ]);

      setGroups(groupList);
      setOverall(mySuggestions.overall);

      if (groupList.length === 0) {
        setTotalGroupExpenses(0);
        setRecentExpenses([]);
        setRecentSettlements([]);
        setMonthlyData([]);
        setCategoryData([]);
        return;
      }

      const [analyticsResults, expenseResults, settlementResults] = await Promise.all([
        Promise.all(groupList.map((g) => analyticsService.getGroupAnalytics(g._id))),
        Promise.all(
          groupList.map((g) =>
            expenseService.getByGroup(g._id).then((list) =>
              list.map((item) => ({ ...item, groupName: g.name, groupId: g._id }))
            )
          )
        ),
        Promise.all(
          groupList.map((g) =>
            settlementService.getByGroup(g._id).then((list) =>
              list.map((item) => ({ ...item, groupName: g.name, groupId: g._id }))
            )
          )
        )
      ]);

      const totalPaise = analyticsResults.reduce(
        (sum, a) => sum + (a.totalExpensesPaise || 0),
        0
      );
      setTotalGroupExpenses(totalPaise / 100);

      const monthMap = new Map();
      const catMap = new Map();
      analyticsResults.forEach((a) => {
        a.monthlyExpenses.forEach((m) => {
          monthMap.set(m.month, (monthMap.get(m.month) || 0) + m.totalPaise);
        });
        a.categoryBreakdown.forEach((c) => {
          catMap.set(c.category, (catMap.get(c.category) || 0) + c.totalPaise);
        });
      });

      setMonthlyData(
        Array.from(monthMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([month, paise]) => ({
            month: formatMonth(month),
            total: paise / 100
          }))
      );

      setCategoryData(
        Array.from(catMap.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([category, paise]) => ({
            name: getCategoryLabel(category),
            category,
            value: paise / 100
          }))
      );

      setRecentExpenses(
        expenseResults
          .flat()
          .sort(
            (a, b) =>
              new Date(b.expenseDate || b.createdAt) -
              new Date(a.expenseDate || a.createdAt)
          )
          .slice(0, 6)
      );

      setRecentSettlements(
        settlementResults
          .flat()
          .sort(
            (a, b) =>
              new Date(b.settledAt || b.createdAt) -
              new Date(a.settledAt || a.createdAt)
          )
          .slice(0, 5)
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingState label="Loading dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const netColor =
    overall.netBalance > 0
      ? "text-brand-700"
      : overall.netBalance < 0
        ? "text-red-600"
        : "text-slate-900";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Welcome back, {user?.name}. Here is your expense overview across{" "}
            {groups.length} {groups.length === 1 ? "group" : "groups"}.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New group
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total group expenses"
          value={formatCurrency(totalGroupExpenses)}
          hint={`Across ${groups.length} active ${groups.length === 1 ? "group" : "groups"}`}
          icon={Wallet}
        />
        <StatCard
          label="You owe"
          value={formatCurrency(overall.totalToPay)}
          hint={overall.totalToPay > 0 ? "Pending settlements" : "All caught up"}
          icon={ArrowUpRight}
          valueColor={overall.totalToPay > 0 ? "text-red-600" : "text-slate-900"}
        />
        <StatCard
          label="Others owe you"
          value={formatCurrency(overall.totalToReceive)}
          hint={overall.totalToReceive > 0 ? "Expected back" : "Nothing pending"}
          icon={ArrowDownLeft}
          valueColor={overall.totalToReceive > 0 ? "text-brand-700" : "text-slate-900"}
        />
        <StatCard
          label="Net balance"
          value={
            overall.netBalance > 0
              ? `+${formatCurrency(overall.netBalance)}`
              : formatCurrency(overall.netBalance)
          }
          hint={
            overall.isSettled
              ? "Fully settled"
              : overall.netBalance > 0
                ? "Net creditor"
                : "Net debtor"
          }
          icon={Scale}
          valueColor={netColor}
        />
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No groups yet"
          description="Create your first group to start adding shared expenses and tracking balances automatically."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create group
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Monthly spending
                </h2>
                <Link
                  to="/analytics"
                  className="text-xs font-medium text-brand-700 hover:underline"
                >
                  View analytics
                </Link>
              </div>
              {monthlyData.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  No expenses recorded yet
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: "#64748B", fontSize: 12 }}
                        axisLine={{ stroke: "#E2E8F0" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#64748B", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        formatter={(value) => [formatCurrency(value), "Spent"]}
                        contentStyle={{
                          borderRadius: 8,
                          border: "1px solid #E2E8F0",
                          fontSize: 12
                        }}
                      />
                      <Bar dataKey="total" fill="#16A34A" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">
                Category breakdown
              </h2>
              {categoryData.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  No categories yet
                </p>
              ) : (
                <>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={70}
                          paddingAngle={2}
                        >
                          {categoryData.map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={CATEGORY_COLORS[entry.category] || "#64748B"}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => formatCurrency(value)}
                          contentStyle={{
                            borderRadius: 8,
                            border: "1px solid #E2E8F0",
                            fontSize: 12
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 space-y-2">
                    {categoryData.slice(0, 5).map((item) => (
                      <div
                        key={item.category}
                        className="flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 text-slate-600">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor:
                                CATEGORY_COLORS[item.category] || "#64748B"
                            }}
                          />
                          {item.name}
                        </div>
                        <span className="font-medium text-slate-900 tabular-nums">
                          {formatCurrency(item.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Recent expenses
                </h2>
                <Link
                  to="/groups"
                  className="text-xs font-medium text-brand-700 hover:underline"
                >
                  All groups
                </Link>
              </div>
              {recentExpenses.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-slate-400">
                  <Receipt className="mx-auto mb-2 h-5 w-5 text-slate-300" />
                  No expenses added yet
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentExpenses.map((expense) => (
                    <Link
                      key={expense._id}
                      to={`/groups/${expense.groupId}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {expense.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {expense.groupName} · Paid by {expense.paidBy?.name || "Member"} ·{" "}
                          {formatDate(expense.expenseDate)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(expense.amount)}
                        </p>
                        <Badge>{getCategoryLabel(expense.category)}</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Recent settlements
                </h2>
                <Link
                  to="/settlements"
                  className="text-xs font-medium text-brand-700 hover:underline"
                >
                  Settle up
                </Link>
              </div>
              {recentSettlements.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-slate-400">
                  No settlements recorded yet
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentSettlements.map((s) => (
                    <div
                      key={s._id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {s.fromUser?.name} paid {s.toUser?.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {s.groupName} · {formatDate(s.settledAt)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-brand-700 tabular-nums">
                        {formatCurrency(s.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <CreateGroupModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadDashboard}
      />
    </div>
  );
}
