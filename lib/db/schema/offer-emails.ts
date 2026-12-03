import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { candidates, companies, createdAt, offersCalculations, profiles, updatedAt, vacancies } from "./internal";

const tz = { withTimezone: true } as const;

export const offerEmails = pgTable(
  "offer_emails",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vacancyId: uuid("vacancy_id")
      .notNull()
      .references(() => vacancies.id, { onDelete: "cascade" }),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    candidateId: uuid("candidate_id").references(() => candidates.id, { onDelete: "set null" }),
    offerCalculationId: uuid("offer_calculation_id").references(() => offersCalculations.id, {
      onDelete: "set null",
    }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id),
    version: integer("version").notNull().default(1),
    contentFingerprint: text("content_fingerprint").notNull(),
    recipientEmail: text("recipient_email").notNull(),
    recipientName: text("recipient_name"),
    companyName: text("company_name"),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    offerDetails: text("offer_details").notNull().default(""),
    attachments: jsonb("attachments").notNull().default([]),
    kamStatus: text("kam_status").notNull().default("pending"),
    kamDecidedBy: uuid("kam_decided_by").references(() => profiles.id),
    kamDecidedAt: timestamp("kam_decided_at", tz),
    kamReason: text("kam_reason"),
    glStatus: text("gl_status").notNull().default("pending"),
    glDecidedBy: uuid("gl_decided_by").references(() => profiles.id),
    glDecidedAt: timestamp("gl_decided_at", tz),
    glReason: text("gl_reason"),
    submittedAt: timestamp("submitted_at", tz),
    sendLockAt: timestamp("send_lock_at", tz),
    sentAt: timestamp("sent_at", tz),
    sentBy: uuid("sent_by").references(() => profiles.id),
    resendId: text("resend_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("idx_offer_emails_vacancy").on(table.vacancyId),
    uniqueIndex("offer_emails_one_open_per_vacancy")
      .on(table.vacancyId)
      .where(sql`${table.sentAt} is null`),
    check("offer_emails_kam_status", sql`${table.kamStatus} in ('pending', 'approved', 'rejected')`),
    check("offer_emails_gl_status", sql`${table.glStatus} in ('pending', 'approved', 'rejected')`),
  ]
);

export const offerEmailDecisions = pgTable(
  "offer_email_decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerEmailId: uuid("offer_email_id")
      .notNull()
      .references(() => offerEmails.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    contentFingerprint: text("content_fingerprint").notNull(),
    seat: text("seat").notNull(),
    decision: text("decision").notNull(),
    reason: text("reason"),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => profiles.id),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("offer_email_decisions_version_seat").on(table.offerEmailId, table.version, table.seat),
    index("idx_offer_email_decisions_email").on(table.offerEmailId),
    check("offer_email_decisions_seat", sql`${table.seat} in ('kam', 'geschaeftsleitung')`),
    check("offer_email_decisions_decision", sql`${table.decision} in ('approved', 'rejected')`),
  ]
);
