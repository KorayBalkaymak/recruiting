"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";

type AppShellProps = {
  children: ReactNode;
  currentUser: {
    fullName: string;
    email: string;
    role: string;
  };
  openRequestsCount: number;
  pendingApprovalsCount: number;
  canManageUsers: boolean;
  canReviewOffers: boolean;
};

export function AppShell({
  children,
  currentUser,
  openRequestsCount,
  pendingApprovalsCount,
  canManageUsers,
  canReviewOffers,
}: AppShellProps) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!navOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setNavOpen(false);
    }
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [navOpen]);

  return (
    <div className="flex h-dvh max-h-dvh overflow-hidden overscroll-none">
      {navOpen ? (
        <button
          type="button"
          aria-label="Menü schließen"
          className="fixed inset-0 z-40 bg-[#0A111B]/55 md:hidden"
          onClick={() => setNavOpen(false)}
        />
      ) : null}
      <Sidebar
        open={navOpen}
        onClose={() => setNavOpen(false)}
        openRequestsCount={openRequestsCount}
        pendingApprovalsCount={pendingApprovalsCount}
        canManageUsers={canManageUsers}
        canReviewOffers={canReviewOffers}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Header currentUser={currentUser} onOpenNav={() => setNavOpen(true)} />
        <main
          data-crm-scroll
          className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-surface-subtle p-3 pb-10 sm:p-6 sm:pb-12 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
