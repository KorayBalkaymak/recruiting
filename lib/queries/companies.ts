import { and, count, desc, eq, ilike, inArray, isNotNull, sql } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { requireCrmStaff } from "@/lib/auth/crm-access";
import { getDb } from "@/lib/db";
import {
  activityLogs,
  candidates,
  companies,
  contacts,
  offerEmails,
  profiles,
  vacancies,
  vacancySubmissions,
} from "@/lib/db/schema";
import { ensureOfferEmailTables } from "@/lib/db/offer-email-schema-compat";
import { isDemoMode } from "@/lib/demo/mode";
import { getDemoStore } from "@/lib/demo/store";
import { toIso, toIsoRequired } from "@/lib/db/crm";
import {
  summarizeOfferApprovalForList,
  type OfferApprovalListSummary,
} from "@/lib/offers/email-approval";
import type { CompanyStatus, VacancyStatus } from "@/types/supabase";

export type CompanyContact = {
  id: string;
  first_name: string;
  last_name: string;
  position: string | null;
  email: string | null;
  phone: string | null;
  is_primary: boolean;
};

export type CompanyActivity = {
  id: string;
  type: string;
  content: string;
  created_at: string;
};

export type CompanyListItem = {
  id: string;
  name: string;
  industry: string | null;
  city: string | null;
  status: CompanyStatus;
  inactive_reason: string | null;
  inactive_since: string | null;
  last_contact_at: string | null;
  months_without_vacancy?: number | null;
  assigned_kam: { id: string; full_name: string } | null;
  contacts: CompanyContact[];
  recent_activity: CompanyActivity[];
  open_vacancies_count: number;
  interest_count: number;
  interests: CompanyListInterest[];
  offer_approval: (OfferApprovalListSummary & { vacancyId: string | null }) | null;
};

export type CompanyListInterest = {
  candidate_id: string;
  first_name: string;
  last_name: string;
  vacancy_title: string;
};

export type CompanyTab = "alle" | "offen" | "in_bearbeitung" | "geschlossen";
export type CompanyListScope = "kunden" | "anfragen";

const EXISTING_CUSTOMER_STATUSES: CompanyStatus[] = ["aktiv", "ohne_aktive_vakanz", "inaktiv"];

const vacancyStatusesByTab: Record<Exclude<CompanyTab, "alle">, VacancyStatus[]> = {
  offen: ["offen"],
  in_bearbeitung: ["in_bearbeitung"],
  geschlossen: ["geschlossen", "besetzt"],
};

export function parseCompanyTab(raw?: string): CompanyTab {
  if (raw === "offen" || raw === "neukunde") return "offen";
  if (raw === "in_bearbeitung" || raw === "aktiv") return "in_bearbeitung";
  if (raw === "geschlossen" || raw === "inaktiv") return "geschlossen";
  return "alle";
}

function mapCompanyRow(row: typeof companies.$inferSelect, kam?: { id: string; fullName: string } | null) {
  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    website: row.website,
    address: row.address,
    city: row.city,
    postal_code: row.postalCode,
    country: row.country,
    status: row.status,
    inactive_reason: row.inactiveReason,
    inactive_since: row.inactiveSince,
    assigned_kam_id: row.assignedKamId,
    last_contact_at: toIso(row.lastContactAt),
    notes: row.notes,
    created_at: toIsoRequired(row.createdAt),
    updated_at: toIsoRequired(row.updatedAt),
    assigned_kam: kam ? { id: kam.id, full_name: kam.fullName } : null,
  };
}

async function demoCompanyIdsForVacancyStatuses(statuses: VacancyStatus[]): Promise<string[]> {
  const supabase = createClient();
  const { data } = await supabase.from("vacancies").select("company_id").in("status", statuses);
  return [...new Set((data ?? []).map((row: { company_id: string | null }) => row.company_id).filter(Boolean))] as string[];
}

async function liveCompanyIdsForVacancyStatuses(statuses: VacancyStatus[]): Promise<string[]> {
  const rows = await getDb()
    .selectDistinct({ companyId: vacancies.companyId })
    .from(vacancies)
    .where(and(isNotNull(vacancies.companyId), inArray(vacancies.status, statuses)));
  return rows.map((row) => row.companyId).filter(Boolean) as string[];
}

function isExistingCustomerStatus(status: unknown) {
  return EXISTING_CUSTOMER_STATUSES.includes(status as CompanyStatus);
}

export async function getCompanyTabCounts(scope: CompanyListScope = "kunden") {
  await requireCrmStaff();
  if (isDemoMode()) {
    const supabase = createClient();
    const { data } = await supabase.from("companies").select("id, status");
    const scoped = (data ?? []).filter((row: { status: string }) =>
      scope === "anfragen" ? row.status === "neukunde" : isExistingCustomerStatus(row.status)
    );
    const scopedIds = new Set(scoped.map((row: { id: string }) => row.id));
    const [offenIds, inProgressIds, closedIds] = await Promise.all([
      demoCompanyIdsForVacancyStatuses(vacancyStatusesByTab.offen),
      demoCompanyIdsForVacancyStatuses(vacancyStatusesByTab.in_bearbeitung),
      demoCompanyIdsForVacancyStatuses(vacancyStatusesByTab.geschlossen),
    ]);
    return {
      alle: scoped.length,
      offen: offenIds.filter((id) => scopedIds.has(id)).length,
      in_bearbeitung: inProgressIds.filter((id) => scopedIds.has(id)).length,
      geschlossen: closedIds.filter((id) => scopedIds.has(id)).length,
    };
  }

  const db = getDb();
  const statusFilter =
    scope === "anfragen"
      ? eq(companies.status, "neukunde")
      : inArray(companies.status, EXISTING_CUSTOMER_STATUSES);
  const [[total], [offen], [inProgress], [closed]] = await Promise.all([
    db.select({ n: count() }).from(companies).where(statusFilter),
    db
      .select({ n: sql<number>`count(distinct ${vacancies.companyId})` })
      .from(vacancies)
      .innerJoin(companies, eq(companies.id, vacancies.companyId))
      .where(and(statusFilter, eq(vacancies.status, "offen"))),
    db
      .select({ n: sql<number>`count(distinct ${vacancies.companyId})` })
      .from(vacancies)
      .innerJoin(companies, eq(companies.id, vacancies.companyId))
      .where(and(statusFilter, eq(vacancies.status, "in_bearbeitung"))),
    db
      .select({ n: sql<number>`count(distinct ${vacancies.companyId})` })
      .from(vacancies)
      .innerJoin(companies, eq(companies.id, vacancies.companyId))
      .where(and(statusFilter, inArray(vacancies.status, ["geschlossen", "besetzt"]))),
  ]);

  return {
    alle: Number(total.n),
    offen: Number(offen.n),
    in_bearbeitung: Number(inProgress.n),
    geschlossen: Number(closed.n),
  };
}

async function enrichCompaniesLive(
  rows: Array<ReturnType<typeof mapCompanyRow> & { months_without_vacancy?: number | null }>
): Promise<CompanyListItem[]> {
  if (rows.length === 0) return [];
  const db = getDb();
  const ids = rows.map((r) => r.id);

  let offerRows: Array<{
    companyId: string | null;
    vacancyId: string;
    submittedAt: Date | string | null;
    sentAt: Date | string | null;
    resendId: string | null;
    kamStatus: string;
    glStatus: string;
    kamReason: string | null;
    glReason: string | null;
  }> = [];
  try {
    await ensureOfferEmailTables();
    offerRows = await getDb()
      .select({
        companyId: vacancies.companyId,
        vacancyId: offerEmails.vacancyId,
        submittedAt: offerEmails.submittedAt,
        sentAt: offerEmails.sentAt,
        resendId: offerEmails.resendId,
        kamStatus: offerEmails.kamStatus,
        glStatus: offerEmails.glStatus,
        kamReason: offerEmails.kamReason,
        glReason: offerEmails.glReason,
      })
      .from(offerEmails)
      .innerJoin(vacancies, eq(vacancies.id, offerEmails.vacancyId))
      .where(inArray(vacancies.companyId, ids))
      .orderBy(desc(offerEmails.updatedAt));
  } catch {
    offerRows = [];
  }

  const [contactRows, activityRows, vacancyRows, interestRows] = await Promise.all([
    db.select().from(contacts).where(inArray(contacts.companyId, ids)),
    db
      .select({
        id: activityLogs.id,
        entityId: activityLogs.entityId,
        type: activityLogs.type,
        content: activityLogs.content,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .where(and(eq(activityLogs.entityType, "company"), inArray(activityLogs.entityId, ids)))
      .orderBy(desc(activityLogs.createdAt)),
    db
      .select({ companyId: vacancies.companyId, status: vacancies.status })
      .from(vacancies)
      .where(
        and(
          inArray(vacancies.companyId, ids),
          inArray(vacancies.status, ["neue_anfrage", "offen", "in_bearbeitung"])
        )
      ),
    db
      .select({
        companyId: vacancies.companyId,
        candidateId: candidates.id,
        firstName: candidates.firstName,
        lastName: candidates.lastName,
        vacancyTitle: vacancies.title,
      })
      .from(vacancySubmissions)
      .innerJoin(vacancies, eq(vacancies.id, vacancySubmissions.vacancyId))
      .innerJoin(candidates, eq(candidates.id, vacancySubmissions.candidateId))
      .where(inArray(vacancies.companyId, ids))
      .orderBy(desc(vacancySubmissions.createdAt)),
  ]);

  return rows.map((row) => ({
    ...row,
    contacts: contactRows
      .filter((c) => c.companyId === row.id)
      .map((c) => ({
        id: c.id,
        first_name: c.firstName,
        last_name: c.lastName,
        position: c.position,
        email: c.email,
        phone: c.phone,
        is_primary: c.isPrimary,
      })),
    recent_activity: activityRows
      .filter((a) => a.entityId === row.id)
      .slice(0, 5)
      .map((a) => ({
        id: a.id,
        type: a.type,
        content: a.content,
        created_at: toIsoRequired(a.createdAt),
      })),
    open_vacancies_count: vacancyRows.filter((v) => v.companyId === row.id).length,
    interests: interestRows
      .filter((v) => v.companyId === row.id)
      .map((v) => ({
        candidate_id: v.candidateId,
        first_name: v.firstName,
        last_name: v.lastName,
        vacancy_title: v.vacancyTitle,
      })),
    interest_count: interestRows.filter((v) => v.companyId === row.id).length,
    offer_approval: latestOfferApproval(
      offerRows.filter((item) => item.companyId === row.id)
    ),
  }));
}

function latestOfferApproval(
  rows: Array<{
    vacancyId: string;
    submittedAt: Date | string | null;
    sentAt: Date | string | null;
    resendId: string | null;
    kamStatus: string;
    glStatus: string;
    kamReason: string | null;
    glReason: string | null;
  }>
): CompanyListItem["offer_approval"] {
  const row = rows[0];
  if (!row) return { ...summarizeOfferApprovalForList({
    submittedAt: null,
    sentAt: null,
    kamStatus: "pending",
    glStatus: "pending",
    kamReason: null,
    glReason: null,
  }), vacancyId: null };
  return {
    ...summarizeOfferApprovalForList({
      submittedAt: toIso(row.submittedAt),
      sentAt: toIso(row.sentAt),
      resendId: row.resendId,
      kamStatus: row.kamStatus,
      glStatus: row.glStatus,
      kamReason: row.kamReason,
      glReason: row.glReason,
    }),
    vacancyId: row.vacancyId,
  };
}

export async function getCompanies(
  tab: CompanyTab,
  options: { search?: string; scope?: CompanyListScope } = {}
): Promise<CompanyListItem[]> {
  await requireCrmStaff();
  const scope = options.scope ?? "kunden";
  if (isDemoMode()) {
    const supabase = createClient();
    let query = supabase
      .from("companies")
      .select("*, assigned_kam:profiles(id, full_name)")
      .order("updated_at", { ascending: false });
    if (options.search) query = query.ilike("name", `%${options.search}%`);
    const { data, error } = await query;
    if (error) throw error;
    let rows = (data ?? []).filter((row: { status: string }) =>
      scope === "anfragen" ? row.status === "neukunde" : isExistingCustomerStatus(row.status)
    );
    if (tab !== "alle") {
      const ids = new Set(await demoCompanyIdsForVacancyStatuses(vacancyStatusesByTab[tab]));
      rows = rows.filter((row: { id: string }) => ids.has(row.id));
    }
    return enrichCompaniesDemo(rows);
  }

  const db = getDb();
  const filters = [
    scope === "anfragen"
      ? eq(companies.status, "neukunde")
      : inArray(companies.status, EXISTING_CUSTOMER_STATUSES),
  ];
  if (options.search?.trim()) filters.push(ilike(companies.name, `%${options.search.trim()}%`));
  if (tab !== "alle") {
    const ids = await liveCompanyIdsForVacancyStatuses(vacancyStatusesByTab[tab]);
    if (ids.length === 0) return [];
    filters.push(inArray(companies.id, ids));
  }

  const rows = await db
    .select({
      company: companies,
      kamId: profiles.id,
      kamName: profiles.fullName,
    })
    .from(companies)
    .leftJoin(profiles, eq(profiles.id, companies.assignedKamId))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(companies.updatedAt));

  return enrichCompaniesLive(
    rows.map((r) =>
      mapCompanyRow(r.company, r.kamId ? { id: r.kamId, fullName: r.kamName! } : null)
    )
  );
}

async function enrichCompaniesDemo(
  rows: { id: string; [key: string]: unknown }[]
): Promise<CompanyListItem[]> {
  if (rows.length === 0) return [];
  const supabase = createClient();
  const ids = rows.map((r) => r.id);
  const [{ data: contactData }, { data: activity }, { data: vacancyCounts }] = await Promise.all([
    supabase.from("contacts").select("*").in("company_id", ids),
    supabase
      .from("activity_logs")
      .select("id, entity_id, type, content, created_at")
      .eq("entity_type", "company")
      .in("entity_id", ids)
      .order("created_at", { ascending: false }),
    supabase
      .from("vacancies")
      .select("company_id, status")
      .in("company_id", ids)
      .in("status", ["neue_anfrage", "offen", "in_bearbeitung"]),
  ]);

  return rows.map((row) => ({
    ...(row as any),
    assigned_kam: (row as any).assigned_kam
      ? { id: (row as any).assigned_kam.id, full_name: (row as any).assigned_kam.full_name }
      : null,
    contacts: (contactData ?? []).filter(
      (c: { company_id: string }) => c.company_id === row.id
    ) as CompanyContact[],
    recent_activity: (activity ?? [])
      .filter((a: { entity_id: string }) => a.entity_id === row.id)
      .slice(0, 5) as CompanyActivity[],
    open_vacancies_count: (vacancyCounts ?? []).filter(
      (v: { company_id: string }) => v.company_id === row.id
    ).length,
    interests: [],
    interest_count: 0,
    offer_approval: latestOfferApproval(
      getDemoStore()
        .offer_emails.filter((item) => {
          const vacancy = getDemoStore().vacancies.find((row) => row.id === item.vacancy_id);
          return vacancy?.company_id === row.id;
        })
        .map((item) => ({
          vacancyId: String(item.vacancy_id),
          submittedAt: (item.submitted_at as string | null) ?? null,
          sentAt: (item.sent_at as string | null) ?? null,
          resendId: (item.resend_id as string | null) ?? null,
          kamStatus: String(item.kam_status ?? "pending"),
          glStatus: String(item.gl_status ?? "pending"),
          kamReason: (item.kam_reason as string | null) ?? null,
          glReason: (item.gl_reason as string | null) ?? null,
        }))
    ),
  }));
}

export async function getCompanyById(id: string) {
  await requireCrmStaff();
  if (isDemoMode()) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("companies")
      .select("*, assigned_kam:profiles(id, full_name), contacts(*)")
      .eq("id", id)
      .single();
    if (error) throw error;
    return data;
  }

  const db = getDb();
  const [row] = await db
    .select({
      company: companies,
      kamId: profiles.id,
      kamName: profiles.fullName,
    })
    .from(companies)
    .leftJoin(profiles, eq(profiles.id, companies.assignedKamId))
    .where(eq(companies.id, id))
    .limit(1);
  if (!row) throw new Error("Kunde nicht gefunden.");

  const contactRows = await db.select().from(contacts).where(eq(contacts.companyId, id));
  return {
    ...mapCompanyRow(row.company, row.kamId ? { id: row.kamId, fullName: row.kamName! } : null),
    contacts: contactRows.map((c) => ({
      id: c.id,
      company_id: c.companyId,
      first_name: c.firstName,
      last_name: c.lastName,
      position: c.position,
      email: c.email,
      phone: c.phone,
      is_primary: c.isPrimary,
      created_at: toIsoRequired(c.createdAt),
      updated_at: toIsoRequired(c.updatedAt),
    })),
  };
}

export type CompanyInterest = {
  id: string;
  status: string;
  created_at: string;
  candidate: { id: string; first_name: string; last_name: string };
  vacancy: { id: string; title: string };
};

export async function getCompanyInterests(companyId: string): Promise<CompanyInterest[]> {
  await requireCrmStaff();
  if (isDemoMode()) {
    const supabase = createClient();
    const { data: vacancyRows } = await supabase.from("vacancies").select("id, title").eq("company_id", companyId);
    const vacancyIds = (vacancyRows ?? []).map((v: { id: string }) => v.id);
    const vacancyMap = new Map((vacancyRows ?? []).map((v: { id: string; title: string }) => [v.id, v.title]));
    if (vacancyIds.length === 0) return [];
    const { data } = await supabase
      .from("vacancy_submissions")
      .select("id, status, created_at, candidate:candidates(id, first_name, last_name), vacancy_id")
      .in("vacancy_id", vacancyIds)
      .order("created_at", { ascending: false });
    return (data ?? []).map((row: {
      id: string;
      status: string;
      created_at: string;
      vacancy_id: string;
      candidate: { id: string; first_name: string; last_name: string } | { id: string; first_name: string; last_name: string }[] | null;
    }) => {
      const candidate = Array.isArray(row.candidate) ? row.candidate[0] : row.candidate;
      return {
        id: row.id,
        status: row.status,
        created_at: row.created_at,
        candidate: candidate ?? { id: "", first_name: "–", last_name: "" },
        vacancy: { id: row.vacancy_id, title: vacancyMap.get(row.vacancy_id) ?? "Vakanz" },
      };
    });
  }

  const rows = await getDb()
    .select({
      id: vacancySubmissions.id,
      status: vacancySubmissions.status,
      createdAt: vacancySubmissions.createdAt,
      candidateId: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      vacancyId: vacancies.id,
      vacancyTitle: vacancies.title,
    })
    .from(vacancySubmissions)
    .innerJoin(vacancies, eq(vacancies.id, vacancySubmissions.vacancyId))
    .innerJoin(candidates, eq(candidates.id, vacancySubmissions.candidateId))
    .where(eq(vacancies.companyId, companyId))
    .orderBy(desc(vacancySubmissions.createdAt));

  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    created_at: toIsoRequired(row.createdAt),
    candidate: { id: row.candidateId, first_name: row.firstName, last_name: row.lastName },
    vacancy: { id: row.vacancyId, title: row.vacancyTitle },
  }));
}
