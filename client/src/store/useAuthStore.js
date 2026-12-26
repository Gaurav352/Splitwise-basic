import { create } from "zustand";
import { authService } from "../services/auth.service.js";
import { setUnauthorizedHandler } from "../services/api.js";

export const useAuthStore = create((set) => {
  setUnauthorizedHandler(() => {
    set({ user: null, isAuthenticated: false, isChecking: false });
  });

  return {
    user: null,
    isAuthenticated: false,
    isChecking: true,

    checkAuth: async () => {
      try {
        const user = await authService.me();
        set({ user, isAuthenticated: true, isChecking: false });
      } catch {
        set({ user: null, isAuthenticated: false, isChecking: false });
      }
    },

    login: async (payload) => {
      const user = await authService.login(payload);
      set({ user, isAuthenticated: true, isChecking: false });
      return user;
    },

    register: async (payload) => {
      const user = await authService.register(payload);
      set({ user, isAuthenticated: true, isChecking: false });
      return user;
    },

    logout: async () => {
      try {
        await authService.logout();
      } finally {
        set({ user: null, isAuthenticated: false, isChecking: false });
      }
    }
  };
});
