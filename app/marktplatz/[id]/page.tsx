import { redirect } from "next/navigation";

export default function MarketplaceProfileRedirect({ params }: { params: { id: string } }) {
  redirect(`/marktplatz/${params.id}/interesse`);
}
