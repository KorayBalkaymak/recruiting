import type { MailAttachment, MailKind, MailMessage } from "./types";

/** Keep labels aligned with lib/candidate/status-labels.ts (inlined for Node tests). */
const PORTAL_STATUS_LABELS: Record<string, string> = {
  draft: "Entwurf",
  submitted: "Eingereicht",
  in_review: "In Prüfung",
  changes_requested: "Änderungen angefordert",
  approved: "Freigegeben",
  rejected: "Abgelehnt",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildStaffInviteEmail(input: {
  to: string;
  fullName: string;
  setupUrl: string;
}): MailMessage {
  const subject = "Einladung zur CMS Recruiting-Plattform";
  const text = [
    `Hallo ${input.fullName},`,
    "",
    "du wurdest zur CMS Recruiting-Plattform eingeladen.",
    "Bitte lege über den folgenden Link ein Passwort fest (Link ist zeitlich begrenzt und nur einmal nutzbar):",
    input.setupUrl,
    "",
    "Falls du diese Einladung nicht erwartet hast, ignoriere diese E-Mail.",
  ].join("\n");

  const html = `
    <p>Hallo ${escapeHtml(input.fullName)},</p>
    <p>du wurdest zur CMS Recruiting-Plattform eingeladen.</p>
    <p>Bitte lege über den folgenden Link ein Passwort fest
    (Link ist zeitlich begrenzt und nur einmal nutzbar):</p>
    <p><a href="${escapeHtml(input.setupUrl)}">Passwort festlegen</a></p>
    <p>Falls du diese Einladung nicht erwartet hast, ignoriere diese E-Mail.</p>
  `.trim();

  return { kind: "staff_invite", to: input.to, subject, text, html };
}

export function buildPasswordResetEmail(input: {
  to: string;
  fullName?: string;
  resetUrl: string;
}): MailMessage {
  const greeting = input.fullName?.trim() ? `Hallo ${input.fullName.trim()},` : "Hallo,";
  const subject = "Passwort zurücksetzen – CMS Recruiting-Plattform";
  const text = [
    greeting,
    "",
    "du hast das Zurücksetzen deines Passworts angefordert.",
    "Nutze den folgenden Link (zeitlich begrenzt, einmalig):",
    input.resetUrl,
    "",
    "Falls du das nicht warst, ignoriere diese E-Mail.",
  ].join("\n");

  const html = `
    <p>${escapeHtml(greeting)}</p>
    <p>du hast das Zurücksetzen deines Passworts angefordert.</p>
    <p>Nutze den folgenden Link (zeitlich begrenzt, einmalig):</p>
    <p><a href="${escapeHtml(input.resetUrl)}">Passwort zurücksetzen</a></p>
    <p>Falls du das nicht warst, ignoriere diese E-Mail.</p>
  `.trim();

  return { kind: "password_reset", to: input.to, subject, text, html };
}

export function buildPortalStatusEmail(input: {
  to: string;
  firstName: string;
  status: string;
  note?: string | null;
  statusUrl: string;
}): MailMessage {
  const label = PORTAL_STATUS_LABELS[input.status] ?? input.status;
  const subject = `Bewerbungsstatus: ${label}`;
  const noteLine = input.note?.trim()
    ? `Hinweis: ${input.note.trim()}`
    : "Weitere Details findest du in deinem Kandidaten-Portal.";

  const text = [
    `Hallo ${input.firstName},`,
    "",
    `der Status deines Profils wurde auf „${label}“ gesetzt.`,
    noteLine,
    "",
    `Portal: ${input.statusUrl}`,
  ].join("\n");

  const html = `
    <p>Hallo ${escapeHtml(input.firstName)},</p>
    <p>der Status deines Profils wurde auf „${escapeHtml(label)}“ gesetzt.</p>
    <p>${escapeHtml(noteLine)}</p>
    <p><a href="${escapeHtml(input.statusUrl)}">Zum Portal</a></p>
  `.trim();

  return { kind: "portal_status", to: input.to, subject, text, html };
}

export function buildPortalSubmittedStaffEmail(input: {
  to: string;
  candidateLabel: string;
  reviewUrl: string;
}): MailMessage {
  const subject = "Neues Kandidatenprofil zur Prüfung";
  const text = [
    "Ein Kandidatenprofil wurde zur Prüfung eingereicht.",
    `Kandidat: ${input.candidateLabel}`,
    `Prüfen: ${input.reviewUrl}`,
  ].join("\n");

  const html = `
    <p>Ein Kandidatenprofil wurde zur Prüfung eingereicht.</p>
    <p>Kandidat: ${escapeHtml(input.candidateLabel)}</p>
    <p><a href="${escapeHtml(input.reviewUrl)}">Zur Prüfung</a></p>
  `.trim();

  return { kind: "portal_submitted", to: input.to, subject, text, html };
}

export function classifyPasswordEmailKind(isInviteContext: boolean): MailKind {
  return isInviteContext ? "staff_invite" : "password_reset";
}

export function buildCandidateVerificationEmail(input: {
  to: string;
  fullName?: string;
  verifyUrl: string;
}): MailMessage {
  const greeting = input.fullName?.trim() ? `Hallo ${input.fullName.trim()},` : "Hallo,";
  const subject = "E-Mail bestätigen – CMS Talents";
  const text = [
    greeting,
    "",
    "bitte bestätige deine E-Mail-Adresse, um das Kandidatenportal nutzen zu können.",
    "Der Link ist 24 Stunden gültig und nur einmal verwendbar:",
    input.verifyUrl,
    "",
    "Falls du kein Konto angelegt hast, ignoriere diese E-Mail.",
  ].join("\n");

  const html = `
    <p>${escapeHtml(greeting)}</p>
    <p>bitte bestätige deine E-Mail-Adresse, um das Kandidatenportal nutzen zu können.</p>
    <p>Der Link ist 24 Stunden gültig und nur einmal verwendbar:</p>
    <p><a href="${escapeHtml(input.verifyUrl)}">E-Mail-Adresse bestätigen</a></p>
    <p>Falls du kein Konto angelegt hast, ignoriere diese E-Mail.</p>
  `.trim();

  return { kind: "email_verification", to: input.to, subject, text, html };
}

export function buildOfferCustomerEmail(input: {
  to: string;
  subject: string;
  body: string;
  attachments?: MailAttachment[];
}): MailMessage {
  const text = input.body.trim();
  const html = `<pre style="font-family:Inter,Arial,sans-serif;white-space:pre-wrap;line-height:1.5;">${escapeHtml(text)}</pre>`;
  return {
    kind: "offer_email_customer",
    to: input.to,
    subject: input.subject,
    text,
    html,
    attachments: input.attachments,
  };
}

export function buildOfferEmailReviewNotice(input: {
  to: string;
  reviewerName: string;
  companyName: string;
  subject: string;
  reviewUrl: string;
}): MailMessage {
  const subject = "Angebots-E-Mail zur Freigabe";
  const text = [
    `Hallo ${input.reviewerName},`,
    "",
    `eine Angebots-E-Mail an ${input.companyName} wartet auf Ihre Freigabe.`,
    `Betreff: ${input.subject}`,
    `Prüfen: ${input.reviewUrl}`,
  ].join("\n");
  const html = `
    <p>Hallo ${escapeHtml(input.reviewerName)},</p>
    <p>eine Angebots-E-Mail an ${escapeHtml(input.companyName)} wartet auf Ihre Freigabe.</p>
    <p>Betreff: ${escapeHtml(input.subject)}</p>
    <p><a href="${escapeHtml(input.reviewUrl)}">Zur Prüfung</a></p>
  `.trim();
  return { kind: "offer_email_review", to: input.to, subject, text, html };
}

export function buildOfferEmailDecisionNotice(input: {
  to: string;
  recruiterName: string;
  companyName: string;
  subject: string;
  approved: boolean;
  reviewUrl: string;
}): MailMessage {
  const subject = input.approved
    ? "Angebots-E-Mail freigegeben"
    : "Angebots-E-Mail abgelehnt";
  const outcome = input.approved ? "freigegeben" : "abgelehnt";
  const text = [
    `Hallo ${input.recruiterName},`,
    "",
    `die Angebots-E-Mail an ${input.companyName} („${input.subject}“) wurde ${outcome}.`,
    input.approved
      ? "Du kannst sie jetzt auf der Anfrage mit „Angebot per Mail senden“ an den Kunden schicken."
      : "Bitte Inhalt anpassen und erneut zur Freigabe einreichen.",
    `Details: ${input.reviewUrl}`,
  ].join("\n");
  const html = `
    <p>Hallo ${escapeHtml(input.recruiterName)},</p>
    <p>die Angebots-E-Mail an ${escapeHtml(input.companyName)} („${escapeHtml(input.subject)}“) wurde ${outcome}.</p>
    <p>${
      input.approved
        ? "Du kannst sie jetzt auf der Anfrage mit „Angebot per Mail senden“ an den Kunden schicken."
        : "Bitte Inhalt anpassen und erneut zur Freigabe einreichen."
    }</p>
    <p><a href="${escapeHtml(input.reviewUrl)}">Zur Anfrage</a></p>
  `.trim();
  return { kind: "offer_email_decision", to: input.to, subject, text, html };
}
