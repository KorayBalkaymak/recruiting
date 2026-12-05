import {
  Users,
  Inbox,
  Building2,
  FileSignature,
  Calculator,
  BarChart3,
  UserCog,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badgeCountKey?: "openRequests" | "pendingApprovals";
  /** When true, only user managers (admin / Geschäftsleitung) see this item. */
  requiresUserManager?: boolean;
  /** When true, only KAM / Geschäftsleitung / admin see this item. */
  requiresOfferReviewer?: boolean;
};

export const navItems: NavItem[] = [
  { label: "Kandidaten", href: "/kandidaten", icon: Users },
  { label: "Kunden", href: "/kunden", icon: Building2 },
  { label: "Anfragen", href: "/anfragen", icon: Inbox, badgeCountKey: "openRequests" },
  {
    label: "Freigaben",
    href: "/freigaben",
    icon: ShieldCheck,
    badgeCountKey: "pendingApprovals",
    requiresOfferReviewer: true,
  },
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
