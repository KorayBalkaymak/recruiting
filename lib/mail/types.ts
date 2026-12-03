export type MailKind =
  | "staff_invite"
  | "password_reset"
  | "portal_status"
  | "portal_submitted"
  | "email_verification"
  | "offer_email_customer"
  | "offer_email_review"
  | "offer_email_decision";

export type MailAttachment = {
  filename: string;
  content: string;
  contentType?: string;
};

export type MailMessage = {
  kind: MailKind;
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: MailAttachment[];
};

export type MailSendResult =
  | { ok: true; provider: "resend" | "demo" | "log"; id?: string }
  | { ok: false; provider: "resend" | "unavailable" | "demo"; reason: string };

export type MailTransport = {
  readonly name: "resend" | "demo" | "unavailable";
  send(message: MailMessage): Promise<MailSendResult>;
};
