"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { navItems, type NavItem } from "@/lib/nav-config";
import { cn } from "@/lib/utils";

type SidebarProps = {
  open?: boolean;
  onClose?: () => void;
  openRequestsCount?: number;
  pendingApprovalsCount?: number;
  canManageUsers?: boolean;
  canReviewOffers?: boolean;
};

const groups: { label: string; hrefs: string[] }[] = [
  { label: "Talente", hrefs: ["/kandidaten"] },
  { label: "Mandate", hrefs: ["/kunden", "/anfragen", "/freigaben"] },
  { label: "Dokumente", hrefs: ["/vertraege"] },
  { label: "Steuerung", hrefs: ["/rechner", "/reporting", "/nutzerverwaltung"] },
];

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({
  open = false,
  onClose,
  openRequestsCount = 0,
  pendingApprovalsCount = 0,
  canManageUsers = false,
  canReviewOffers = false,
}: SidebarProps) {
  const pathname = usePathname();
  const visibleItems = navItems.filter(
    (item) =>
      (!item.requiresUserManager || canManageUsers) &&
      (!item.requiresOfferReviewer || canReviewOffers)
  );
  const byHref = new Map(visibleItems.map((item) => [item.href, item]));

  return (
    <aside
      className={cn(
        "flex h-full min-h-0 w-[min(18rem,calc(100vw-2.5rem))] shrink-0 flex-col bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white",
        "fixed inset-y-0 left-0 z-50 transition-transform duration-200 ease-out md:static md:z-0 md:w-[15.5rem] md:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full"
      )}
    >
      <div className="flex h-16 shrink-0 items-center gap-3 px-5 md:h-[4.25rem]">
        <div className="flex h-8 w-8 items-center justify-center bg-[#C85A32] text-[10px] font-semibold tracking-[0.14em] text-white">
          CMS
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium tracking-[-0.02em] text-white">CMS Talents</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Private desk</p>
        </div>
        <button
          type="button"
          className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white md:hidden"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
          <span className="sr-only">Menü schließen</span>
        </button>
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
                    item.badgeCountKey === "openRequests"
                      ? openRequestsCount
                      : item.badgeCountKey === "pendingApprovals"
                        ? pendingApprovalsCount
                        : undefined;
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
                              active ? "bg-[#C85A32]" : "bg-transparent"
                            )}
                            aria-hidden
                          />
                          <Icon
                            className={cn("h-4 w-4 shrink-0", active ? "text-[#C85A32]" : "text-white/40")}
                            strokeWidth={1.6}
                          />
                          <span className="truncate tracking-[-0.01em]">{item.label}</span>
                        </span>
                        {!!badgeCount && (
                          <span
                            className={cn(
                              "flex h-5 min-w-5 items-center justify-center px-1.5 text-[10px] font-semibold tabular-nums",
                              active ? "bg-[#C85A32] text-white" : "bg-white/10 text-white/70"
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
    </aside>
  );
}
