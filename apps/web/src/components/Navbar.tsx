import { Link, useLocation } from "react-router-dom";
import {
  Sparkles,
  Store,
  PackageCheck,
  User,
  Terminal,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAuthStore } from "../stores/useAuthStore";

export function Navbar() {
  const { user } = useAuthStore();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: "/genie", label: "Genie AI", icon: Sparkles },
    { to: "/explore", label: "Explore", icon: Store },
    { to: "/orders", label: "Orders", icon: PackageCheck },
    { to: "/profile", label: "Profile", icon: User },
    { to: "/developer", label: "MCP / Dev", icon: Terminal },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-orange-100/80 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 via-rose-500 to-amber-500 text-white shadow-md shadow-orange-500/25 transition group-hover:scale-105">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="font-display text-lg font-extrabold tracking-tight text-stone-900">
              Twiggy{" "}
              <span className="bg-gradient-to-r from-orange-600 via-rose-500 to-amber-600 bg-clip-text text-transparent">
                Genie
              </span>
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-rose-500/80">
              MCP Food Commerce
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1.5 rounded-2xl border border-orange-100/80 bg-orange-50/40 p-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm shadow-orange-500/25"
                    : "text-stone-600 hover:bg-white/80 hover:text-orange-700"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user && (
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-full border border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-teal-50 to-amber-50 px-3.5 py-1.5 text-xs font-semibold text-stone-700 shadow-2xs transition hover:border-orange-300"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
              <span className="capitalize text-emerald-800">{user.profile.diet}</span>
              <span className="text-stone-300">•</span>
              <span className="text-stone-700">{user.profile.city}</span>
              <span className="text-stone-300">•</span>
              <span className="text-orange-700">₹{user.profile.defaultBudgetRupees}</span>
            </Link>
          )}
        </div>

        <button
          type="button"
          className="rounded-xl border border-orange-100 bg-orange-50/70 p-2 text-orange-700 hover:bg-orange-100 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-orange-100 bg-white/95 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    active
                      ? "bg-gradient-to-r from-orange-500 to-rose-500 text-white"
                      : "text-stone-700 hover:bg-orange-50 hover:text-orange-700"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
