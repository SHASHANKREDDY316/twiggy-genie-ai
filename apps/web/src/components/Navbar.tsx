import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Sparkles,
  Store,
  PackageCheck,
  User,
  Terminal,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAuthStore } from "../stores/useAuthStore";

export function Navbar() {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: "/genie", label: "Genie AI", icon: Sparkles },
    { to: "/explore", label: "Explore", icon: Store },
    { to: "/orders", label: "Orders", icon: PackageCheck },
    { to: "/profile", label: "Profile", icon: User },
    { to: "/developer", label: "MCP / Dev", icon: Terminal },
  ];

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="font-display text-lg font-extrabold tracking-tight text-stone-900">
              Twiggy <span className="text-orange-600">Genie</span>
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-stone-400">
              MCP Food Commerce
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-orange-50 text-orange-700"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="capitalize">{user.profile.diet}</span>
                <span className="text-stone-300">•</span>
                <span>{user.profile.city}</span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-stone-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
            >
              Sign in / Demo
            </Link>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-orange-50 hover:text-orange-700"
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            {user ? (
              <button
                onClick={() => {
                  setMobileOpen(false);
                  void handleLogout();
                }}
                className="mt-2 flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium text-stone-700"
              >
                <LogOut className="h-4 w-4" />
                Sign out ({user.name})
              </button>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="mt-2 rounded-xl bg-orange-600 px-4 py-2 text-center text-sm font-semibold text-white"
              >
                Sign in / Demo
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
