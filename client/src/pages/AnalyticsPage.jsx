import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { BarChart3 } from "lucide-react";
import { groupService } from "../services/group.service.js";
import { analyticsService } from "../services/analytics.service.js";
import { StatCard } from "../components/StatCard.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { ErrorState } from "../components/ErrorState.jsx";
import { CATEGORY_COLORS } from "../utils/constants.js";
import {
  formatCurrency,
  formatMonth,
  getCategoryLabel,
  getErrorMessage
} from "../utils/format.js";

export function AnalyticsPage() {
  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (groupId) => {
    setLoading(true);
    setError("");
    try {
      const groupList = await groupService.getAll();
      setGroups(groupList);

      if (groupList.length === 0) {
        setAnalytics(null);
        return;
      }

      const targetId =
        groupId && groupList.some((g) => g._id === groupId)
          ? groupId
          : groupList[0]._id;
      setSelectedGroupId(targetId);

      const data = await analyticsService.getGroupAnalytics(targetId);
      setAnalytics(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load analytics"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleGroupChange = async (e) => {
    const nextId = e.target.value;
    setSelectedGroupId(nextId);
    setLoading(true);
    setError("");
    try {
      const data = await analyticsService.getGroupAnalytics(nextId);
      setAnalytics(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load analytics"));
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingState label="Loading analytics..." />;
  if (error) return <ErrorState message={error} onRetry={() => loadAnalytics(selectedGroupId)} />;

  if (groups.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Analytics
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Detailed spending insights across your groups.
          </p>
        </div>
        <EmptyState
          icon={BarChart3}
          title="No groups to analyze"
          description="Create a group and add expenses to view spending trends and breakdowns."
        />
      </div>
    );
  }

  const monthlyChartData = (analytics?.monthlyExpenses || []).map((m) => ({
    month: formatMonth(m.month),
    total: m.total,
    count: m.count
  }));

  const categoryChartData = (analytics?.categoryBreakdown || []).map((c) => ({
    name: getCategoryLabel(c.category),
    category: c.category,
    total: c.total,
    percentage: c.percentage
  }));

  const individualChartData = (analytics?.individualSpending || []).map((m) => ({
    name: m.name,
    Paid: m.totalPaid,
    Share: m.totalShare
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Analytics
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Spending patterns, category splits, and member contributions.
          </p>
        </div>
        <select
          value={selectedGroupId}
          onChange={handleGroupChange}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        >
          {groups.map((g) => (
            <option key={g._id} value={g._id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total group spending"
          value={formatCurrency(analytics?.totalExpenses || 0)}
        />
        <StatCard label="Total expenses" value={analytics?.expenseCount || 0} />
        <StatCard
          label="Pending members"
          value={analytics?.pendingBalances?.length || 0}
        />
        <StatCard
          label="Top category"
          value={
            categoryChartData.length > 0 ? categoryChartData[0].name : "None"
          }
          hint={
            categoryChartData.length > 0
              ? `${categoryChartData[0].percentage}% of total`
              : ""
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            Monthly spending trend
          </h2>
          {monthlyChartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No data yet</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyChartData}>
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
                    formatter={(value) => [formatCurrency(value), "Total"]}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #E2E8F0",
                      fontSize: 12
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#16A34A"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#16A34A" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            Category-wise expenses
          </h2>
          {categoryChartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No data yet</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryChartData}
                    dataKey="total"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {categoryChartData.map((entry) => (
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
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">
          Individual spending (paid vs. share)
        </h2>
        {individualChartData.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">No data yet</p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={individualChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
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
                  formatter={(value) => formatCurrency(value)}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid #E2E8F0",
                    fontSize: 12
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Paid" fill="#16A34A" radius={[5, 5, 0, 0]} maxBarSize={42} />
                <Bar dataKey="Share" fill="#94A3B8" radius={[5, 5, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
