import Link from "next/link";
import { ArrowLeft, Mail, Phone, Star } from "lucide-react";
import { and, desc, eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { getDb } from "@/lib/db";
import { activityLogs, profiles, vacancies } from "@/lib/db/schema";
import { requireStaff } from "@/lib/auth";
import { toIsoRequired } from "@/lib/db/crm";
import { isDemoMode } from "@/lib/demo/mode";
import { getCompanyById, getCompanyInterests } from "@/lib/queries/companies";
import { Badge } from "@/components/ui/badge";
import { companyStatusLabels, companyInactiveReasonLabels, vacancyStatusLabels, submissionStatusLabels } from "@/lib/labels";
import { formatDate } from "@/lib/utils";
import { CompanyStatusControl } from "@/components/kunden/company-status-control";
import { CompanyNoteForm } from "@/components/kunden/company-note-form";
import { RequestClaimButton } from "@/components/kunden/request-claim-button";
import { OfferEmailPanel } from "@/components/vakanzen/offer-email-panel";
import { getOfferEmailPanel } from "@/lib/offers/offer-email-service";

async function getCompanyDetailExtras(companyId: string) {
  if (isDemoMode()) {
    const supabase = createClient();
    const [{ data: vacancyRows }, { data: activityRows }] = await Promise.all([
      supabase
        .from("vacancies")
        .select(
          "id, title, status, employment_type, location, requirements, assigned_recruiter_id, created_at, assigned_recruiter:profiles(full_name)"
        )
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      supabase
        .from("activity_logs")
        .select("id, type, content, created_at")
        .eq("entity_type", "company")
        .eq("entity_id", companyId)
        .order("created_at", { ascending: false }),
    ]);
    return {
      vacancies: ((vacancyRows ?? []) as Array<{
        id: string;
        title: string;
        status: string;
        employment_type?: string;
        location?: string | null;
        requirements?: string | null;
        assigned_recruiter_id?: string | null;
        assigned_recruiter?: { full_name?: string | null } | null;
        created_at: string;
      }>).map((v) => ({
        id: v.id,
        title: v.title,
        status: v.status,
        employment_type: v.employment_type,
        location: v.location ?? null,
        requirements: v.requirements ?? null,
        assigned_recruiter_id: v.assigned_recruiter_id ?? null,
        assigned_recruiter_name: v.assigned_recruiter?.full_name ?? null,
        created_at: v.created_at,
      })),
      activity: activityRows ?? [],
    };
  }

  const db = getDb();
  const [vacancyRows, activityRows] = await Promise.all([
    db
      .select({
        id: vacancies.id,
        title: vacancies.title,
        status: vacancies.status,
        employmentType: vacancies.employmentType,
        location: vacancies.location,
        requirements: vacancies.requirements,
        assignedRecruiterId: vacancies.assignedRecruiterId,
        createdAt: vacancies.createdAt,
        recruiterName: profiles.fullName,
      })
      .from(vacancies)
      .leftJoin(profiles, eq(profiles.id, vacancies.assignedRecruiterId))
      .where(eq(vacancies.companyId, companyId))
      .orderBy(desc(vacancies.createdAt)),
    db
      .select({
        id: activityLogs.id,
        type: activityLogs.type,
        content: activityLogs.content,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .where(and(eq(activityLogs.entityType, "company"), eq(activityLogs.entityId, companyId)))
      .orderBy(desc(activityLogs.createdAt)),
  ]);

  return {
    vacancies: vacancyRows.map((v) => ({
      id: v.id,
      title: v.title,
      status: v.status,
      employment_type: v.employmentType,
      location: v.location,
      requirements: v.requirements,
      assigned_recruiter_id: v.assignedRecruiterId,
      assigned_recruiter_name: v.recruiterName,
      created_at: toIsoRequired(v.createdAt),
    })),
    activity: activityRows.map((a) => ({
      id: a.id,
      type: a.type,
      content: a.content,
      created_at: toIsoRequired(a.createdAt),
    })),
  };
}

export default async function CompanyDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { anfrage?: string };
}) {
  const staff = await requireStaff();
  const company = await getCompanyById(params.id);
  const [{ vacancies: companyVacancies, activity }, interests] = await Promise.all([
    getCompanyDetailExtras(params.id),
    getCompanyInterests(params.id),
  ]);
  const statusInfo = companyStatusLabels[company.status as keyof typeof companyStatusLabels];
  const openRequest =
    companyVacancies.find((v) => v.id === searchParams.anfrage) ??
    companyVacancies.find((v) => v.status === "neue_anfrage") ??
    companyVacancies.find((v) => v.status === "offen" || v.status === "in_bearbeitung") ??
    companyVacancies[0] ??
    null;
  const offerEmail = openRequest ? await getOfferEmailPanel(openRequest.id) : null;

  return (
    <div className="flex flex-col gap-4">
      <Link href="/kunden" className="flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" />
        Zurück zur Kundenliste
      </Link>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-4">
          <div className="crm-panel p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold text-ink">{company.name}</h1>
                <p className="text-sm text-ink-muted">
                  {[company.industry, [company.postal_code, company.city].filter(Boolean).join(" "), company.country]
                    .filter(Boolean)
                    .join(" · ") || "Kein Standort hinterlegt"}
                </p>
                {company.website ? (
                  <a href={company.website} className="mt-1 block text-sm text-brand hover:underline">
                    {company.website}
                  </a>
                ) : null}
                {company.address ? <p className="mt-1 text-sm text-ink-muted">{company.address}</p> : null}
                {company.notes ? <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink">{company.notes}</p> : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                {company.status === "inaktiv" && company.inactive_reason && (
                  <span className="text-xs text-ink-muted">
                    {companyInactiveReasonLabels[company.inactive_reason]}
                  </span>
                )}
              </div>
            </div>
          </div>

          {openRequest ? (
            <div className="crm-panel bg-[#E4572E] p-5 text-white">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">Anfrage</p>
              <h2 className="mt-1 text-lg font-semibold text-white">{openRequest.title}</h2>
              <p className="mt-1 text-sm text-white/80">
                {[openRequest.location, formatDate(openRequest.created_at)].filter(Boolean).join(" · ")}
              </p>
              {openRequest.requirements ? (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-white/90">{openRequest.requirements}</p>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <RequestClaimButton
                  vacancyId={openRequest.id}
                  assignedRecruiterId={openRequest.assigned_recruiter_id ?? null}
                  assignedRecruiterName={openRequest.assigned_recruiter_name ?? null}
                  currentUserId={staff.id}
                />
                <a
                  href="#angebots-email"
                  className="inline-flex min-h-11 items-center justify-center bg-white px-4 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#E4572E]"
                >
                  Angebot per Mail senden
                </a>
              </div>
            </div>
          ) : null}

          {offerEmail ? (
            <div id="angebots-email">
              <OfferEmailPanel panel={offerEmail} />
            </div>
          ) : null}

          <div className="crm-panel">
            <div className="flex items-center justify-between border-b border-surface-border px-5 py-3">
              <h2 className="text-sm font-medium text-ink">Vakanzen</h2>
              <Link href="/vakanzen/neu" className="text-xs font-medium text-[#E4572E] hover:underline">
                Vakanz anlegen
              </Link>
            </div>
            {companyVacancies.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-muted">Noch keine Vakanzen erfasst.</p>
            ) : (
              <ul className="divide-y divide-surface-border">
                {companyVacancies.map((v: { id: string; title: string; status: string }) => {
                  const vStatus = vacancyStatusLabels[v.status as keyof typeof vacancyStatusLabels];
                  return (
                    <li key={v.id} className="flex items-center justify-between px-5 py-3 text-sm">
                      <Link href={`/vakanzen/${v.id}`} className="text-ink hover:text-brand">
                        {v.title}
                      </Link>
                      <Badge variant={vStatus.variant}>{vStatus.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="crm-panel">
            <div className="border-b border-surface-border px-5 py-3">
              <h2 className="text-sm font-medium text-ink">Interessenten</h2>
            </div>
            {interests.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-muted">Noch keine Interessenten an diesem Kunden.</p>
            ) : (
              <ul className="divide-y divide-surface-border">
                {interests.map((interest) => (
                  <li key={interest.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <Link
                        href={`/kandidaten/${interest.candidate.id}`}
                        className="font-medium text-ink hover:text-brand"
                      >
                        {interest.candidate.first_name} {interest.candidate.last_name}
                      </Link>
                      <p className="truncate text-xs text-ink-muted">
                        {interest.vacancy.title} · {formatDate(interest.created_at)}
                      </p>
                    </div>
                    <Badge variant="neutral">
                      {submissionStatusLabels[interest.status] ?? interest.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="crm-panel">
            <div className="border-b border-surface-border px-5 py-3">
              <h2 className="text-sm font-medium text-ink">Historie & Notizen</h2>
            </div>
            <div className="px-5 py-4">
              <CompanyNoteForm companyId={company.id} />
            </div>
            {activity.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-ink-muted">Noch keine Aktivitäten erfasst.</p>
            ) : (
              <ul className="divide-y divide-surface-border">
                {activity.map((a: { id: string; content: string; created_at: string }) => (
                  <li key={a.id} className="px-5 py-3 text-sm">
                    <p className="text-ink">{a.content}</p>
                    <p className="text-xs text-ink-muted">{formatDate(a.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="crm-panel p-4">
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-muted">
              Status verwalten
            </h3>
            <CompanyStatusControl
              companyId={company.id}
              status={company.status}
              inactiveReason={company.inactive_reason}
            />
          </div>

          <div className="crm-panel p-4">
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-muted">
              Zugewiesener KAM
            </h3>
            <p className="text-sm text-ink">{company.assigned_kam?.full_name ?? "Nicht zugewiesen"}</p>
          </div>

          <div className="crm-panel p-4">
            <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-ink-muted">
              Ansprechpartner
            </h3>
            {(!company.contacts || company.contacts.length === 0) ? (
              <p className="text-sm text-ink-muted">Keine Ansprechpartner hinterlegt.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {company.contacts.map((contact: any) => (
                  <li key={contact.id} className="rounded-md border border-surface-border p-3">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                      {contact.first_name} {contact.last_name}
                      {contact.is_primary && (
                        <Star className="h-3.5 w-3.5 fill-brand text-brand" />
                      )}
                    </p>
                    {contact.position && <p className="text-xs text-ink-muted">{contact.position}</p>}
                    <div className="mt-1.5 flex flex-col gap-1 text-xs text-ink-muted">
                      {contact.email && (
                        <a href={`mailto:${contact.email}`} className="flex items-center gap-1 hover:text-brand">
                          <Mail className="h-3 w-3" /> {contact.email}
                        </a>
                      )}
                      {contact.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {contact.phone}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
