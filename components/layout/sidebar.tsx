"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems, type NavItem } from "@/lib/nav-config";
import { cn } from "@/lib/utils";

type SidebarProps = {
  openRequestsCount?: number;
  canManageUsers?: boolean;
};

const groups: { label: string; hrefs: string[] }[] = [
  { label: "Übersicht", hrefs: ["/uebersicht"] },
  { label: "Talente", hrefs: ["/kandidaten", "/portal-pruefungen"] },
  { label: "Mandate", hrefs: ["/kunden", "/vakanzen", "/anfragen", "/einreichungen"] },
  { label: "Dokumente", hrefs: ["/unterlagen", "/vertraege"] },
  { label: "Steuerung", hrefs: ["/rechner", "/reporting", "/nutzerverwaltung"] },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/uebersicht") return pathname === "/uebersicht";
  return pathname.startsWith(href);
}

export function Sidebar({ openRequestsCount = 0, canManageUsers = false }: SidebarProps) {
  const pathname = usePathname();
  const visibleItems = navItems.filter((item) => !item.requiresUserManager || canManageUsers);
  const byHref = new Map(visibleItems.map((item) => [item.href, item]));

  return (
    <aside className="flex h-full min-h-0 w-[15.5rem] shrink-0 flex-col bg-[#141414] text-white">
      <div className="flex h-[4.25rem] shrink-0 items-center gap-3 px-5">
        <div className="flex h-8 w-8 items-center justify-center bg-[#E4572E] text-[10px] font-semibold tracking-[0.14em] text-white">
          CMS
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-medium tracking-[-0.02em] text-white">CMS Talents</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Private desk</p>
        </div>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-6 pt-1">
        {groups.map((group) => {
          const items = group.hrefs
            .map((href) => byHref.get(href))
            .filter((item): item is NavItem => Boolean(item));
          if (items.length === 0) return null;
          return (
            <div key={group.label} className="mb-5">
              <p className="px-3 pb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-white/30">
                {group.label}
              </p>
              <ul className="flex flex-col">
                {items.map((item) => {
                  const active = isActivePath(pathname, item.href);
                  const Icon = item.icon;
                  const badgeCount =
                    item.badgeCountKey === "openRequests" ? openRequestsCount : undefined;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "group flex items-center justify-between px-3 py-2 text-[13px] transition-colors",
                          active
                            ? "bg-white/[0.06] text-white"
                            : "text-white/45 hover:bg-white/[0.04] hover:text-white"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "h-4 w-px shrink-0",
                              active ? "bg-[#E4572E]" : "bg-transparent"
                            )}
                            aria-hidden
                          />
                          <Icon
                            className={cn("h-4 w-4 shrink-0", active ? "text-[#E4572E]" : "text-white/40")}
                            strokeWidth={1.6}
                          />
                          <span className="truncate tracking-[-0.01em]">{item.label}</span>
                        </span>
                        {!!badgeCount && (
                          <span
                            className={cn(
                              "flex h-5 min-w-5 items-center justify-center px-1.5 text-[10px] font-semibold tabular-nums",
                              active ? "bg-[#E4572E] text-white" : "bg-white/10 text-white/70"
                            )}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="px-5 py-4">
        <div className="h-px bg-white/10" />
        <p className="mt-4 text-[10px] uppercase tracking-[0.16em] text-white/30">Interner Zugriff</p>
        <p className="mt-1 text-[11px] text-white/40">Nur für das CMS-Team</p>
      </div>
    </aside>
  );
}
