import { create } from "zustand";
import type { DietType } from "@twiggy/shared";
import { apiFetch } from "../services/api";

export interface UserProfileData {
  diet: DietType;
  allergens: string[];
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  defaultBudgetPaise: number;
  defaultBudgetRupees: number;
  preferences: Record<string, unknown>;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  profile: UserProfileData;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  fetchMe: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  fetchMe: async () => {
    set({ loading: true });
    try {
      const data = await apiFetch<{ user: AuthUser }>("/api/auth/me");
      set({ user: data.user, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
  setUser: (user) => set({ user, loading: false }),
  logout: async () => {
    localStorage.removeItem("tg_eval_bearer");
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    set({ user: null, loading: false });
  },
}));
