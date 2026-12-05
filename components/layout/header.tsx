"use client";

import { Menu, Search } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/utils";
import { LogoutMenuItem } from "@/components/layout/logout-button";

type HeaderProps = {
  currentUser?: {
    fullName: string;
    email: string;
    role: string;
  } | null;
  onOpenNav?: () => void;
};

export function Header({ currentUser, onOpenNav }: HeaderProps) {
  const [firstName, lastName] = (currentUser?.fullName ?? "").split(" ");

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-surface-border bg-white px-3 sm:h-16 sm:gap-4 sm:px-6">
      <button
        type="button"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink hover:bg-surface-subtle md:hidden"
        onClick={onOpenNav}
      >
        <Menu className="h-5 w-5" />
        <span className="sr-only">Menü öffnen</span>
      </button>
      <div className="relative min-w-0 flex-1 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          placeholder="Suchen…"
          className="h-9 w-full rounded-md border border-surface-border bg-surface-subtle py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 rounded-md py-1 pl-1 pr-2 transition-colors hover:bg-surface-subtle"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-light text-xs font-semibold text-brand">
              {initials(firstName, lastName) || "??"}
            </span>
            <span className="hidden text-left text-sm leading-tight sm:block">
              <span className="block font-medium text-ink">
                {currentUser?.fullName ?? "Unbekannter Nutzer"}
              </span>
              <span className="block text-xs text-ink-muted">
                {currentUser?.role ?? ""}
              </span>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>{currentUser?.email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <LogoutMenuItem />
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
