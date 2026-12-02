import {
  Users,
  Building2,
  Inbox,
  FileSignature,
  Calculator,
  BarChart3,
  UserCog,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badgeCountKey?: "openRequests";
  /** When true, only user managers (admin / Geschäftsleitung) see this item. */
  requiresUserManager?: boolean;
};

export const navItems: NavItem[] = [
  { label: "Kandidaten", href: "/kandidaten", icon: Users },
  { label: "Kunden", href: "/kunden", icon: Building2 },
  { label: "Anfragen", href: "/anfragen", icon: Inbox, badgeCountKey: "openRequests" },
  { label: "Verträge", href: "/vertraege", icon: FileSignature },
  { label: "Verrechnungssatzrechner", href: "/rechner", icon: Calculator },
  { label: "Reporting", href: "/reporting", icon: BarChart3 },
  {
    label: "Nutzerverwaltung",
    href: "/nutzerverwaltung",
    icon: UserCog,
    requiresUserManager: true,
  },
];
