import { create } from "zustand";
import { inviteService } from "../services/invite.service.js";

export const useInviteStore = create((set) => ({
  pendingCount: 0,
  refreshPendingCount: async () => {
    try {
      const list = await inviteService.getMyInvites();
      set({ pendingCount: list.length });
    } catch {
      set({ pendingCount: 0 });
    }
  },
  setPendingCount: (count) => set({ pendingCount: Math.max(0, count) })
}));
