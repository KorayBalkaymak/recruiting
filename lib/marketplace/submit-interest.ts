import "server-only";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  candidateDocuments,
  candidatePortalProfiles,
  companies,
  contacts,
  vacancies,
  vacancySubmissions,
} from "@/lib/db/schema";
import { isDemoMode } from "@/lib/demo/mode";
import { getDemoStore } from "@/lib/demo/store";
import { getPublicMarketplaceProfile } from "@/lib/queries/public-marketplace";

export type MarketplaceInterestInput = {
  candidateId: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  location?: string;
  message: string;
};

function trim(value: string | undefined, max: number) {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function splitName(full: string) {
  const parts = full.split(" ").filter(Boolean);
  if (parts.length === 0) return { firstName: "Ansprechpartner", lastName: "Firma" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "—" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export async function submitMarketplaceInterest(raw: MarketplaceInterestInput) {
  const candidateId = trim(raw.candidateId, 80);
  const companyName = trim(raw.companyName, 120);
  const contactName = trim(raw.contactName, 80);
  const email = trim(raw.email, 180).toLowerCase();
  const phone = trim(raw.phone, 40);
  const location = trim(raw.location, 80);
  const message = trim(raw.message, 2000);

  if (!candidateId) throw new Error("Ungültiges Profil.");
  if (companyName.length < 2) throw new Error("Bitte den Firmennamen angeben.");
  if (contactName.length < 2) throw new Error("Bitte einen Ansprechpartner angeben.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Bitte eine gültige E-Mail-Adresse angeben.");
  }
  if (phone.length < 6) throw new Error("Bitte eine Telefonnummer angeben.");
  if (message.length < 10) throw new Error("Bitte kurz beschreiben, worum es geht (mind. 10 Zeichen).");

  const profile = await getPublicMarketplaceProfile(candidateId);
  if (!profile?.hasExpose) {
    throw new Error("Dieses Profil ist nicht mehr öffentlich verfügbar.");
  }

  const title = `Interesse an ${profile.displayName}${profile.desiredRole ? ` · ${profile.desiredRole}` : ""}`;
  const requirements = [
    `Marktplatz-Anfrage für ${profile.displayName}.`,
    profile.desiredRole ? `Rolle: ${profile.desiredRole}` : null,
    `Firma: ${companyName}`,
    `Kontakt: ${contactName} · ${email}${phone ? ` · ${phone}` : ""}`,
    location ? `Einsatzort: ${location}` : null,
    "",
    message,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const { firstName, lastName } = splitName(contactName);
  const now = new Date();

  if (isDemoMode()) {
    const store = getDemoStore();
    const companyId = crypto.randomUUID();
    const contactId = crypto.randomUUID();
    const vacancyId = crypto.randomUUID();
    store.companies.push({
      id: companyId,
      name: companyName,
      status: "neukunde",
      city: location || null,
      country: "Deutschland",
      notes: "Anfrage über den öffentlichen Marktplatz.",
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    });
    store.contacts.push({
      id: contactId,
      company_id: companyId,
      first_name: firstName,
      last_name: lastName,
      email,
      phone: phone || null,
      is_primary: true,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    });
    store.vacancies.push({
      id: vacancyId,
      company_id: companyId,
      contact_id: contactId,
      title,
      source: "portal",
      status: "neue_anfrage",
      employment_type: "festanstellung",
      requirements,
      currency: "EUR",
      location: location || profile.city,
      filled_candidate_id: candidateId,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    });
    store.vacancy_submissions.push({
      id: crypto.randomUUID(),
      vacancy_id: vacancyId,
      candidate_id: candidateId,
      status: "angefragt",
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    });
    return { ok: true as const };
  }

  const db = getDb();
  const [approved] = await db
    .select({ candidateId: candidatePortalProfiles.candidateId })
    .from(candidatePortalProfiles)
    .innerJoin(
      candidateDocuments,
      and(
        eq(candidateDocuments.candidateId, candidatePortalProfiles.candidateId),
        eq(candidateDocuments.kind, "expose"),
        eq(candidateDocuments.sensitivity, "original")
      )
    )
    .where(
      and(
        eq(candidatePortalProfiles.candidateId, candidateId),
        eq(candidatePortalProfiles.status, "approved")
      )
    )
    .limit(1);
  if (!approved) throw new Error("Dieses Profil ist nicht mehr öffentlich verfügbar.");

  const [company] = await db
    .insert(companies)
    .values({
      name: companyName,
      city: location || profile.city,
      country: "Deutschland",
      status: "neukunde",
      notes: "Anfrage über den öffentlichen Marktplatz.",
    })
    .returning({ id: companies.id });

  const [contact] = await db
    .insert(contacts)
    .values({
      companyId: company.id,
      firstName,
      lastName,
      email,
      phone: phone || null,
      isPrimary: true,
    })
    .returning({ id: contacts.id });

  const [vacancy] = await db
    .insert(vacancies)
    .values({
      companyId: company.id,
      contactId: contact.id,
      title,
      source: "portal",
      status: "neue_anfrage",
      employmentType: "festanstellung",
      requirements,
      currency: "EUR",
      location: location || profile.city,
      filledCandidateId: candidateId,
    })
    .returning({ id: vacancies.id });

  await db.insert(vacancySubmissions).values({
    vacancyId: vacancy.id,
    candidateId,
    status: "angefragt",
  });

  return { ok: true as const };
}
