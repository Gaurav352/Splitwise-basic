import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus, Users } from "lucide-react";
import { groupService } from "../services/group.service.js";
import { balanceService } from "../services/balance.service.js";
import { Button } from "../components/Button.jsx";
import { Badge } from "../components/Badge.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { ErrorState } from "../components/ErrorState.jsx";
import { CreateGroupModal } from "../components/CreateGroupModal.jsx";
import { formatCurrency, getErrorMessage, getInitials } from "../utils/format.js";

export function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [balanceByGroup, setBalanceByGroup] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [groupList, suggestions] = await Promise.all([
        groupService.getAll(),
        balanceService.getMySuggestions()
      ]);
      setGroups(groupList);
      const map = {};
      suggestions.groups.forEach((g) => {
        map[g.groupId] = g.mySummary;
      });
      setBalanceByGroup(map);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load groups"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  if (loading) return <LoadingState label="Loading groups..." />;
  if (error) return <ErrorState message={error} onRetry={loadGroups} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Groups</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage your shared rooms, members, and group expenses.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New group
        </Button>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No groups yet"
          description="Create a group for your trip, apartment, or team to split expenses."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create group
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => {
            const summary = balanceByGroup[group._id];
            const net = summary?.netBalance || 0;
            const statusTone =
              net > 0 ? "green" : net < 0 ? "red" : "neutral";
            const statusText =
              net > 0
                ? `Receive ${formatCurrency(net)}`
                : net < 0
                  ? `Owe ${formatCurrency(Math.abs(net))}`
                  : "Settled";

            return (
              <Link
                key={group._id}
                to={`/groups/${group._id}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate text-base font-semibold text-slate-900 group-hover:text-brand-700">
                      {group.name}
                    </h2>
                    <Badge tone={statusTone}>{statusText}</Badge>
                  </div>
                  {group.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {group.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div className="flex items-center -space-x-2">
                    {group.members.slice(0, 4).map((member) => (
                      <div
                        key={member._id}
                        title={member.name}
                        className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-[10px] font-semibold text-slate-700"
                      >
                        {getInitials(member.name)}
                      </div>
                    ))}
                    {group.members.length > 4 && (
                      <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-slate-200 text-[10px] font-semibold text-slate-700">
                        +{group.members.length - 4}
                      </div>
                    )}
                    <span className="pl-3 text-xs text-slate-500">
                      {group.members.length}{" "}
                      {group.members.length === 1 ? "member" : "members"}
                    </span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <CreateGroupModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadGroups}
      />
    </div>
  );
}
