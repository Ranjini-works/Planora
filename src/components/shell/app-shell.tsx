"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import { ALL_NAV_ITEMS, NAV_GROUPS, SETTINGS_ITEM, type NavItem } from "@/config/navigation";
import { branding } from "@/config/branding";
import { cn } from "@/lib/utils";
import { useProfile } from "@/lib/data/profile";
import { Dialog } from "@/components/ui/dialog";
import { NotificationBell, useReminderPolling } from "@/components/notifications/notification-center";
import { QuickAddDialog, type QuickAddType } from "@/components/quick-add/quick-add";
import { BloomMark } from "./bloom-mark";
import { Avatar } from "./avatar";

const QuickAddContext = createContext<(type?: QuickAddType) => void>(() => undefined);
export const useQuickAdd = () => useContext(QuickAddContext);

function isActive(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { profile } = useProfile();
  const dark = isActive(path, "/calendar");
  const [quickAdd, setQuickAdd] = useState<{ open: boolean; type?: QuickAddType }>({ open: false });
  const [moreOpen, setMoreOpen] = useState(false);

  useReminderPolling();
  const openQuickAdd = useCallback((type?: QuickAddType) => setQuickAdd({ open: true, type }), []);

  // Keyboard shortcut: "c" (create) or Ctrl/Cmd+K, ignored while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === "c")) {
        if (document.querySelector("dialog[open]")) return;
        e.preventDefault();
        openQuickAdd();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openQuickAdd]);

  const name = profile.display_name || "there";

  return (
    <QuickAddContext.Provider value={openQuickAdd}>
      <div className={cn("min-h-dvh transition-colors duration-300", dark ? "bg-cal-bg" : "bg-canvas")}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>

        {/* Desktop sidebar (image 1) */}
        <aside
          className={cn(
            "fixed inset-y-3 left-3 z-40 hidden w-[232px] flex-col rounded-[22px] px-4 py-6 lg:flex",
            dark ? "bg-black text-cal-text" : "bg-sidebar text-sidebar-text",
          )}
          aria-label="Main navigation"
        >
          <div className="px-2">
            <p className="eyebrow !text-sidebar-muted truncate !tracking-[0.18em]">{name}</p>
            <Link href="/today" className="mt-1 flex items-center gap-2 text-[24px] font-bold tracking-tight">
              {branding.name}
            </Link>
          </div>
          <nav className="scrollbar-thin mt-6 flex-1 space-y-6 overflow-y-auto">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 px-2 text-[12px] font-medium text-sidebar-muted">{group.label}</p>
                <ul className="space-y-0.5">
                  {group.items.map((item) => (
                    <SidebarLink key={item.href} item={item} active={isActive(path, item.href)} />
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="mt-4 space-y-1 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => openQuickAdd()}
              className="press flex w-full items-center justify-between rounded-xl bg-white/[0.08] px-3 py-2.5 text-[14px] font-semibold transition-colors hover:bg-white/[0.14]"
            >
              <span className="flex items-center gap-2.5">
                <Plus className="h-[18px] w-[18px]" /> Quick add
              </span>
              <kbd className="rounded-md bg-white/10 px-1.5 text-[11px] font-medium text-sidebar-muted">C</kbd>
            </button>
            <ul className="space-y-0.5">
              <SidebarLink item={SETTINGS_ITEM} active={isActive(path, SETTINGS_ITEM.href)} />
            </ul>
            <div className="flex items-center gap-2.5 px-2 pt-2">
              <Avatar size={30} />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{profile.display_name || "Your profile"}</span>
              <NotificationBell dark />
            </div>
          </div>
        </aside>

        {/* Tablet rail */}
        <aside
          className={cn(
            "fixed inset-y-3 left-3 z-40 hidden w-[68px] flex-col items-center rounded-[22px] py-4 md:flex lg:hidden",
            dark ? "bg-black" : "bg-sidebar",
          )}
          aria-label="Main navigation"
        >
          <Link href="/today" aria-label={`${branding.name} home`}>
            <BloomMark className="h-10 w-10" />
          </Link>
          <nav className="no-scrollbar mt-4 flex flex-1 flex-col items-center gap-1 overflow-y-auto">
            {ALL_NAV_ITEMS.map((item) => {
              const active = isActive(path, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  title={item.label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "grid h-11 w-11 place-items-center rounded-xl transition-colors",
                    active ? "bg-white text-ink" : "text-sidebar-muted hover:bg-white/10 hover:text-white",
                  )}
                >
                  <item.icon className="h-5 w-5" />
                </Link>
              );
            })}
          </nav>
          <div className="mt-2 flex flex-col items-center gap-2">
            <NotificationBell dark />
            <button
              type="button"
              onClick={() => openQuickAdd()}
              aria-label="Quick add"
              className="press grid h-11 w-11 place-items-center rounded-xl bg-cal-lime text-black"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </aside>

        {/* Mobile top bar */}
        <header
          className={cn(
            "sticky top-0 z-30 flex items-center justify-between px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 backdrop-blur md:hidden",
            dark ? "bg-cal-bg/90 text-cal-text" : "bg-canvas/90",
          )}
        >
          <Link href="/today" className="flex items-center gap-2">
            <BloomMark className="h-8 w-8" />
            <span className="text-lg font-bold">{branding.name}</span>
          </Link>
          <div className="flex items-center gap-1">
            <NotificationBell dark={dark} />
            <Link href="/settings" aria-label="Settings" className="ml-1">
              <Avatar size={32} />
            </Link>
          </div>
        </header>

        <main id="main" className={cn("md:pl-[84px] lg:pl-[248px]", "pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-6")}>
          <div
            className={cn(
              dark ? "px-2 pt-1 md:px-3 md:py-3" : "mx-auto min-w-0 max-w-[1360px] px-4 py-4 sm:px-6 md:py-6 lg:px-8 lg:py-7",
            )}
          >
            {children}
          </div>
        </main>

        {/* Mobile bottom nav */}
        <nav
          aria-label="Primary"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-sidebar px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] text-sidebar-text md:hidden"
        >
          <ul className="grid grid-cols-6 items-end">
            {[ALL_NAV_ITEMS[0], ALL_NAV_ITEMS[1]].map((item) => (
              <BottomLink key={item.href} item={item} active={isActive(path, item.href)} />
            ))}
            <li className="flex justify-center">
              <button
                type="button"
                onClick={() => openQuickAdd()}
                aria-label="Quick add"
                className="press -mt-5 grid h-13 w-13 place-items-center rounded-2xl bg-cal-lime text-black shadow-lg ring-4 ring-sidebar"
                style={{ height: 52, width: 52 }}
              >
                <Plus className="h-6 w-6" />
              </button>
            </li>
            {[ALL_NAV_ITEMS[2], ALL_NAV_ITEMS[3]].map((item) => (
              <BottomLink key={item.href} item={item} active={isActive(path, item.href)} />
            ))}
            <li>
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className={cn(
                  "flex w-full flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-medium",
                  ALL_NAV_ITEMS.slice(4).some((i) => isActive(path, i.href)) ? "text-white" : "text-sidebar-muted",
                )}
              >
                <MoreHorizontal className="h-[22px] w-[22px]" />
                More
              </button>
            </li>
          </ul>
        </nav>

        <Dialog open={moreOpen} onClose={() => setMoreOpen(false)} title="All sections">
          <ul className="grid grid-cols-3 gap-2 pb-2">
            {ALL_NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-center text-[13px] font-semibold",
                    isActive(path, item.href) ? "border-sidebar bg-sidebar text-white" : "border-line bg-white",
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </Dialog>

        <QuickAddDialog
          open={quickAdd.open}
          initialType={quickAdd.type}
          onClose={() => setQuickAdd({ open: false })}
        />
      </div>
    </QuickAddContext.Provider>
  );
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex items-center gap-3 rounded-xl px-3 py-2 text-[14.5px] transition-colors",
          active ? "bg-white/[0.07] font-semibold text-white" : "text-sidebar-text/85 hover:bg-white/[0.05] hover:text-white",
        )}
      >
        {active ? <span className="absolute top-1.5 bottom-1.5 -left-1 w-[3px] rounded-full bg-white" aria-hidden /> : null}
        <item.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
        {item.label}
      </Link>
    </li>
  );
}

function BottomLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-medium transition-colors",
          active ? "text-white" : "text-sidebar-muted",
        )}
      >
        <item.icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} />
        {item.label}
      </Link>
    </li>
  );
}
