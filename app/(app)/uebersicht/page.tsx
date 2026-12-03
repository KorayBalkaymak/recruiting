import { redirect } from "next/navigation";
import { STAFF_HOME } from "@/lib/auth/route-policy";

export default function UebersichtPage() {
  redirect(STAFF_HOME);
}
