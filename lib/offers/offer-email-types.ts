import type { ApprovalTrack, OfferEmailLifecycle, StoredOfferAttachment } from "./email-approval";

export type OfferInterestWorkItem = {
  role: string;
  period: string;
  description: string;
};

export type OfferInterestProfile = {
  id: string;
  publicName: string | null;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  desiredRole: string | null;
  location: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  hourlyRateNet: number | null;
  desiredSalaryMin: number | null;
  desiredSalaryMax: number | null;
  availabilityDate: string | null;
  yearsExperience: number | null;
  summary: string | null;
  skills: string[];
  keywords: string[];
  qualifications: string[];
  industryExperience: string[];
  certificates: string[];
  workHistory: OfferInterestWorkItem[];
  linkedToOffer: boolean;
};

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
  billingRate: string | null;
  assignmentLocation: string | null;
  assignmentDurationMonths: string | null;
  candidates: Array<{ id: string; label: string }>;
  interestProfiles: OfferInterestProfile[];
  calculations: Array<{ id: string; label: string }>;
  email: OfferEmailRecord | null;
  lifecycle: OfferEmailLifecycle;
  canEdit: boolean;
  canSubmit: boolean;
  canSend: boolean;
  canDecideKam: boolean;
  canDecideGl: boolean;
  viewerRole: "recruiter" | "kam" | "geschaeftsleitung" | "admin";
  mailReady: boolean;
  candidateDispatchBlocked: boolean;
  candidateDispatchBlockReason: string | null;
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
