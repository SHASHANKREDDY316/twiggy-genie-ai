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
  error: string | null;
  fetchMe: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  resetSession: () => Promise<void>;
}

async function bootstrapGuestSession(): Promise<AuthUser> {
  localStorage.removeItem("tg_eval_bearer");
  const { token } = await apiFetch<{ token: string }>("/api/eval/token", {
    method: "POST",
    body: JSON.stringify({
      diet: "veg",
      allergens: ["peanuts"],
      city: "Bengaluru",
      budget: 500,
    }),
  });
  localStorage.setItem("tg_eval_bearer", token);
  const data = await apiFetch<{ user: AuthUser }>("/api/auth/me");
  return data.user;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  error: null,
  fetchMe: async () => {
    set({ loading: true, error: null });
    try {
      const data = await apiFetch<{ user: AuthUser }>("/api/auth/me");
      set({ user: data.user, loading: false, error: null });
    } catch {
      try {
        const guest = await bootstrapGuestSession();
        set({ user: guest, loading: false, error: null });
      } catch (err) {
        set({
          user: null,
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : "Could not initialize local session.",
        });
      }
    }
  },
  setUser: (user) => set({ user, loading: false, error: null }),
  resetSession: async () => {
    set({ loading: true, error: null });
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    try {
      const fresh = await bootstrapGuestSession();
      set({ user: fresh, loading: false, error: null });
    } catch (err) {
      set({
        user: null,
        loading: false,
        error: err instanceof Error ? err.message : "Failed to reset session.",
      });
    }
  },
}));
