import { redirect } from "next/navigation";
import { canReviewOffers, requireStaff } from "@/lib/auth";
import { STAFF_HOME } from "@/lib/auth/route-policy";
import { DeskHero } from "@/components/ui/desk-hero";
import { ApprovalQueue } from "@/components/freigaben/approval-queue";
import { listPendingOfferApprovals } from "@/lib/offers/offer-email-service";

export default async function FreigabenPage() {
  const staff = await requireStaff();
  if (!canReviewOffers(staff.role)) {
    redirect(STAFF_HOME);
  }

  const panels = await listPendingOfferApprovals();

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Prüfung"
        title="Freigaben"
        description="Angebots-E-Mails zur Prüfung durch KAM und Geschäftsleitung. Beide entscheiden unabhängig; nach zwei Freigaben geht die Mail an die hinterlegte Anfrage-Adresse."
      />
      <ApprovalQueue panels={panels} />
    </div>
  );
}
