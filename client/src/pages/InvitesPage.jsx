import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Clock, Mail, Users, X } from "lucide-react";
import { inviteService } from "../services/invite.service.js";
import { useToastStore } from "../store/useToastStore.js";
import { useInviteStore } from "../store/useInviteStore.js";
import { Button } from "../components/Button.jsx";
import { Badge } from "../components/Badge.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { ErrorState } from "../components/ErrorState.jsx";
import { formatDate, getErrorMessage } from "../utils/format.js";

function formatExpiry(expiresAt) {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  if (days > 0) return `Expires in ${days}d ${remHours}h`;
  if (hours > 0) return `Expires in ${hours}h`;
  const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
  return `Expires in ${mins}m`;
}

export function InvitesPage() {
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const toast = useToastStore();
  const setPendingCount = useInviteStore((s) => s.setPendingCount);
  const navigate = useNavigate();

  const loadInvites = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await inviteService.getMyInvites();
      setInvites(list);
      setPendingCount(list.length);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load invitations"));
    } finally {
      setLoading(false);
    }
  }, [setPendingCount]);

  useEffect(() => {
    loadInvites();
  }, [loadInvites]);

  const handleAccept = async (invite) => {
    setBusyId(invite._id);
    try {
      const res = await inviteService.acceptInvite(invite._id);
      toast.success(res.message || "Joined group");
      setInvites((prev) => {
        const next = prev.filter((item) => item._id !== invite._id);
        setPendingCount(next.length);
        return next;
      });
      if (res.data?.group?._id) {
        navigate(`/groups/${res.data.group._id}`);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to accept invitation"));
      loadInvites();
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (invite) => {
    setBusyId(invite._id);
    try {
      await inviteService.declineInvite(invite._id);
      toast.success("Invitation declined");
      setInvites((prev) => {
        const next = prev.filter((item) => item._id !== invite._id);
        setPendingCount(next.length);
        return next;
      });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to decline invitation"));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingState label="Loading invitations..." />;
  if (error) return <ErrorState message={error} onRetry={loadInvites} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Invitations
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Pending room invites sent to your email. Invites expire automatically after 2 days.
        </p>
      </div>

      {invites.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No pending invitations"
          description="When someone invites you to a group room, it will appear here."
        />
      ) : (
        <div className="space-y-3">
          {invites.map((invite) => {
            const isBusy = busyId === invite._id;
            const memberCount = invite.group?.members?.length || 0;
            return (
              <div
                key={invite._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      {invite.group?.name || "Group room"}
                    </h2>
                    <Badge tone="amber">
                      <Clock className="mr-1 h-3 w-3" />
                      {formatExpiry(invite.expiresAt)}
                    </Badge>
                  </div>
                  {invite.group?.description && (
                    <p className="text-xs text-slate-500">
                      {invite.group.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>
                      Invited by{" "}
                      <span className="font-medium text-slate-700">
                        {invite.invitedBy?.name}
                      </span>{" "}
                      ({invite.invitedBy?.email})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {memberCount} {memberCount === 1 ? "member" : "members"}
                    </span>
                    <span>Sent {formatDate(invite.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => handleDecline(invite)}
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    disabled={isBusy}
                    onClick={() => handleAccept(invite)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {isBusy ? "Joining..." : "Accept & Join"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
