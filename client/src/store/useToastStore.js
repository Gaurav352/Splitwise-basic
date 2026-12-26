import { create } from "zustand";

let nextId = 1;

export const useToastStore = create((set) => ({
  toasts: [],
  addToast: (type, message) => {
    const id = nextId++;
    set((state) => ({
      toasts: [...state.toasts, { id, type, message }]
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id)
      }));
    }, 3800);
  },
  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    }));
  },
  success: (message) => {
    useToastStore.getState().addToast("success", message);
  },
  error: (message) => {
    useToastStore.getState().addToast("error", message);
  }
}));
