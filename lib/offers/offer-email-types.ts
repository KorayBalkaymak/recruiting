import type { ApprovalTrack, OfferEmailLifecycle, StoredOfferAttachment } from "./email-approval";

export type OfferEmailRecord = {
  id: string;
  vacancyId: string;
  companyId: string | null;
  candidateId: string | null;
  offerCalculationId: string | null;
  createdBy: string;
  version: number;
  contentFingerprint: string;
  recipientEmail: string;
  recipientName: string;
  companyName: string;
  subject: string;
  body: string;
  offerDetails: string;
  attachments: StoredOfferAttachment[];
  kam: ApprovalTrack;
  gl: ApprovalTrack;
  submittedAt: string | null;
  sendLockAt: string | null;
  sentAt: string | null;
  sentBy: string | null;
  resendId: string | null;
};

export type OfferEmailPanelView = {
  vacancyId: string;
  vacancyTitle: string;
  companyId: string | null;
  companyName: string;
  assignedKamId: string | null;
  assignedKamName: string | null;
  contactName: string;
  contactEmail: string;
  senderName: string;
  senderEmail: string;
  candidates: Array<{ id: string; label: string }>;
  interestProfiles: Array<{
    id: string;
    firstName: string;
    lastName: string;
    title: string | null;
    location: string | null;
    hourlyRateNet: number | null;
    availabilityDate: string | null;
    summary: string | null;
    skills: string[];
    linkedToOffer: boolean;
  }>;
  calculations: Array<{ id: string; label: string }>;
  email: OfferEmailRecord | null;
  lifecycle: OfferEmailLifecycle;
  canEdit: boolean;
  canSubmit: boolean;
  canSend: boolean;
  canDecideKam: boolean;
  canDecideGl: boolean;
  mailReady: boolean;
};

export type OfferEmailDraftInput = {
  vacancyId: string;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  body: string;
  offerDetails: string;
  candidateId?: string | null;
  offerCalculationId?: string | null;
  attachments?: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentBase64: string;
  }>;
};
