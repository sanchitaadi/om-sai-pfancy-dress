"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bell,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Shirt,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PwaInstallButton } from "@/components/pwa/PwaSupport";
import { formatDateTimeDisplay } from "@/lib/constants";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { DashboardNotification, Profile } from "@/lib/types";

interface AdminShellProps {
  profile: Profile;
  initialNotifications: DashboardNotification[];
  isLocalPreview: boolean;
  children: React.ReactNode;
}

export function AdminShell({
  profile,
  initialNotifications,
  isLocalPreview,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] =
    useState<DashboardNotification[]>(initialNotifications);
  const [liveToast, setLiveToast] = useState<DashboardNotification | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const pushIncoming = (incoming: DashboardNotification) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 30);
      });
      setLiveToast(incoming);
      setTimeout(() => {
        setLiveToast((cur) => (cur?.id === incoming.id ? null : cur));
      }, 7000);
    };

    if (!isLocalPreview) {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const channel = supabase
        .channel("osfd-dashboard-notifications")
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "dashboard_notifications",
          },
          (payload) => {
            if (payload.new) {
              pushIncoming(payload.new as DashboardNotification);
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    // Local preview realtime stream via SSE
    const source = new EventSource("/api/admin/notifications/stream");
    const onNotif = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data) as DashboardNotification;
        pushIncoming(data);
      } catch {
        // ignore malformed event
      }
    };
    source.addEventListener("notification", onNotif);
    return () => {
      source.removeEventListener("notification", onNotif);
      source.close();
    };
  }, [isLocalPreview]);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  }

  const navItems = [
    {
      href: "/admin",
      label: "Dashboard",
      icon: LayoutDashboard,
      exact: true,
      ownerOnly: false,
    },
    {
      href: "/admin/orders",
      label: "Orders",
      icon: ClipboardList,
      exact: false,
      ownerOnly: false,
    },
    {
      href: "/admin/stock",
      label: "Costume Stock",
      icon: Shirt,
      exact: false,
      ownerOnly: false,
    },
    {
      href: "/admin/reports",
      label: "Reports",
      icon: BarChart3,
      exact: false,
      ownerOnly: true,
    },
    {
      href: "/admin/users",
      label: "Users & Settings",
      icon: Users,
      exact: false,
      ownerOnly: true,
    },
  ].filter((item) => !item.ownerOnly || profile.role === "owner");

  const isActiveLink = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-peacock-900 text-ivory-100">
      <div className="border-b border-white/10 px-5 py-5">
        <Link href="/admin" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marigold-500/20 ring-1 ring-marigold-400/50">
            <Sparkles className="h-5 w-5 text-marigold-400" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold leading-tight tracking-tight text-ivory-50">
              Om Sai
            </p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-marigold-400/90">
              Fancy Dress Desk
            </p>
          </div>
        </Link>
      </div>

      <div className="px-3 pt-4">
        <Link
          href="/admin/orders/new"
          onClick={() => setMobileOpen(false)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-marigold-500 px-3.5 py-2.5 text-sm font-semibold text-peacock-950 shadow-sm transition hover:bg-marigold-400"
        >
          <Plus className="h-4 w-4" />
          New Rental Order
        </Link>
      </div>

      <nav className="mt-4 flex-1 space-y-1 px-3">
        {navItems.map((item) => {
          const active = isActiveLink(item.href, item.exact);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-peacock-700/80 text-ivory-50 ring-1 ring-marigold-400/40"
                  : "text-ivory-200/80 hover:bg-white/5 hover:text-ivory-50"
              }`}
            >
              <Icon
                className={`h-4 w-4 ${
                  active ? "text-marigold-400" : "text-ivory-300/70"
                }`}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <PwaInstallButton variant="sidebar" />
        <Link
          href="/"
          target="_blank"
          className="mb-3 flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs text-ivory-200/80 transition hover:bg-white/10 hover:text-ivory-50"
        >
          <span>Public Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ivory-50">
              {profile.full_name}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  profile.role === "owner"
                    ? "bg-marigold-500/20 text-marigold-300 ring-1 ring-marigold-400/40"
                    : "bg-peacock-600/40 text-peacock-100 ring-1 ring-peacock-100/20"
                }`}
              >
                {profile.role}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign out"
            className="rounded-lg p-2 text-ivory-200/75 transition hover:bg-white/10 hover:text-ivory-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory-100">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="no-print fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-peacock-950/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: -270 }}
              animate={{ x: 0 }}
              exit={{ x: -270 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="relative h-full w-64 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-ivory-200 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
              {SidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ivory-300 bg-ivory-50/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-ivory-300 bg-white p-2 text-peacock-900 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-lg font-semibold text-peacock-900">
                Om Sai Fancy Dress
              </h1>
            </div>
            {isLocalPreview && (
              <span className="hidden rounded-full border border-marigold-500/40 bg-marigold-100 px-2.5 py-0.5 text-[11px] font-medium text-peacock-900 sm:inline-flex">
                Local Preview DB
              </span>
            )}
          </div>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-ivory-300 bg-white text-peacock-900 transition hover:border-marigold-500/60 hover:bg-ivory-50"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rani-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 top-12 z-40 w-80 rounded-2xl border border-ivory-300 bg-white shadow-xl sm:w-96"
                >
                  <div className="flex items-center justify-between border-b border-ivory-200 px-4 py-3">
                    <span className="text-sm font-semibold text-peacock-900">
                      Live Alerts
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-peacock-700 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-ivory-200 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">
                        No alerts yet. Real-time customer tracking opens will appear here.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 text-xs transition ${
                            n.is_read ? "bg-white" : "bg-marigold-100/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-peacock-900">{n.title}</p>
                            {!n.is_read && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rani-600" />
                            )}
                          </div>
                          <p className="mt-0.5 text-slate-600">{n.body}</p>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                            <span>{formatDateTimeDisplay(n.created_at)}</span>
                            {n.order_id && (
                              <Link
                                href={`/admin/orders/${n.order_id}`}
                                onClick={() => setNotifOpen(false)}
                                className="font-medium text-peacock-700 hover:underline"
                              >
                                View order
                              </Link>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* Live Toast on First Tracking Open */}
        <AnimatePresence>
          {liveToast && (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              role="status"
              className="no-print fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-marigold-400/60 bg-peacock-900 p-4 text-ivory-50 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-marigold-400">
                    Real-Time Tracking Alert
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">{liveToast.title}</p>
                  <p className="mt-1 text-xs text-ivory-200/85">{liveToast.body}</p>
                  {liveToast.order_id && (
                    <Link
                      href={`/admin/orders/${liveToast.order_id}`}
                      onClick={() => setLiveToast(null)}
                      className="mt-2 inline-block text-xs font-semibold text-marigold-400 underline"
                    >
                      Open Order Details →
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLiveToast(null)}
                  className="rounded-lg p-1 text-ivory-300 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
