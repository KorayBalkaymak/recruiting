import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyContentChange,
  applyDecision,
  applySubmit,
  canDecideOfferEmailSeat,
  deriveOfferEmailLifecycle,
  evaluateDecisionAttempt,
  evaluateEditAttempt,
  evaluateReleaseSendAttempt,
  evaluateSendAttempt,
  evaluateSubmitAttempt,
  fingerprintOfferEmailContent,
  summarizeOfferApprovalForList,
  type OfferEmailActor,
  type OfferEmailApprovalState,
  type OfferEmailContent,
} from "./email-approval.ts";

const recruiter: OfferEmailActor = { id: "recruiter-1", role: "recruiter" };
const kam: OfferEmailActor = { id: "kam-1", role: "kam" };
const otherKam: OfferEmailActor = { id: "kam-2", role: "kam" };
const gl: OfferEmailActor = { id: "gl-1", role: "geschaeftsleitung" };
const admin: OfferEmailActor = { id: "admin-1", role: "admin" };

const content: OfferEmailContent = {
  recipientEmail: "kunde@example.com",
  recipientName: "Julia Hoffmann",
  subject: "Angebot Senior Java",
  body: "Sehr geehrte Damen und Herren,\n\nanbei unser Angebot.",
  offerDetails: "95 EUR/Std., 6 Monate",
  attachments: [{ fileName: "angebot.pdf", mimeType: "application/pdf", sizeBytes: 1200, checksum: "abc" }],
};

function state(overrides: Partial<OfferEmailApprovalState> = {}): OfferEmailApprovalState {
  return {
    version: 1,
    contentFingerprint: fingerprintOfferEmailContent(content),
    createdBy: recruiter.id,
    assignedKamId: kam.id,
    kam: { status: "pending", decidedBy: null, decidedByName: null, decidedAt: null, reason: null },
    gl: { status: "pending", decidedBy: null, decidedByName: null, decidedAt: null, reason: null },
    submittedAt: "2026-12-03T10:00:00.000Z",
    sentAt: null,
    sendLockAt: null,
    ...overrides,
  };
}

describe("offer email dual approval", () => {
  it("dispatches after a single KAM or management approval", () => {
    const kamOnly = applyDecision({
      state: state(),
      seat: "kam",
      decision: "approved",
      actor: kam,
      actorName: "Max",
      decidedAt: "2026-12-03T11:00:00.000Z",
    });
    assert.equal(deriveOfferEmailLifecycle(kamOnly), "fully_approved");
    assert.equal(
      evaluateReleaseSendAttempt({ fingerprint: kamOnly.contentFingerprint, state: kamOnly }).ok,
      true
    );

    const glOnly = applyDecision({
      state: state(),
      seat: "geschaeftsleitung",
      decision: "approved",
      actor: gl,
      actorName: "Sabine",
      decidedAt: "2026-12-03T11:00:00.000Z",
    });
    assert.equal(deriveOfferEmailLifecycle(glOnly), "fully_approved");
    assert.equal(
      evaluateSendAttempt({ actor: recruiter, fingerprint: glOnly.contentFingerprint, state: glOnly }).ok,
      true
    );
    assert.equal(
      evaluateSendAttempt({ actor: gl, fingerprint: glOnly.contentFingerprint, state: glOnly }).ok,
      true
    );
    assert.equal(
      evaluateSendAttempt({ actor: kam, fingerprint: kamOnly.contentFingerprint, state: kamOnly }).ok,
      true
    );
  });

  it("blocks send until at least one seat has approved", () => {
    const pending = state();
    assert.equal(deriveOfferEmailLifecycle(pending), "pending_approval");
    assert.equal(evaluateSendAttempt({ actor: recruiter, fingerprint: pending.contentFingerprint, state: pending }).ok, false);
  });

  it("blocks send when the KAM rejects", () => {
    const rejected = applyDecision({
      state: state(),
      seat: "kam",
      decision: "rejected",
      actor: kam,
      actorName: "Max",
      reason: "Satz zu niedrig",
      decidedAt: "2026-12-03T11:00:00.000Z",
    });
    assert.equal(deriveOfferEmailLifecycle(rejected), "rejected");
    const send = evaluateSendAttempt({
      actor: recruiter,
      fingerprint: rejected.contentFingerprint,
      state: rejected,
    });
    assert.equal(send.ok, false);
    if (!send.ok) assert.equal(send.reason, "not_approved");
  });

  it("blocks send when management rejects without a prior approval", () => {
    const rejected = applyDecision({
      state: state(),
      seat: "geschaeftsleitung",
      decision: "rejected",
      actor: gl,
      actorName: "Sabine",
      reason: "Kunde nicht anschreiben",
      decidedAt: "2026-12-03T12:00:00.000Z",
    });
    assert.equal(deriveOfferEmailLifecycle(rejected), "rejected");
    assert.equal(
      evaluateSendAttempt({ actor: recruiter, fingerprint: rejected.contentFingerprint, state: rejected }).ok,
      false
    );
  });

  it("rejects recruiter self-approval and unprivileged API-style decisions", () => {
    assert.equal(canDecideOfferEmailSeat(recruiter, "kam", state()), false);
    assert.equal(canDecideOfferEmailSeat(recruiter, "geschaeftsleitung", state()), false);
    const asRecruiter = evaluateDecisionAttempt({
      actor: recruiter,
      seat: "kam",
      decision: "approved",
      fingerprint: state().contentFingerprint,
      state: state(),
    });
    assert.equal(asRecruiter.ok, false);
    if (!asRecruiter.ok) assert.equal(asRecruiter.reason, "forbidden");

    const selfKam = evaluateDecisionAttempt({
      actor: kam,
      seat: "kam",
      decision: "approved",
      fingerprint: state().contentFingerprint,
      state: state({ createdBy: kam.id }),
    });
    assert.equal(selfKam.ok, false);
    if (!selfKam.ok) assert.equal(selfKam.reason, "self_approval");
  });

  it("lets any KAM decide the KAM seat", () => {
    const other = evaluateDecisionAttempt({
      actor: otherKam,
      seat: "kam",
      decision: "approved",
      fingerprint: state().contentFingerprint,
      state: state(),
    });
    assert.equal(other.ok, true);

    const assigned = evaluateDecisionAttempt({
      actor: kam,
      seat: "kam",
      decision: "approved",
      fingerprint: state().contentFingerprint,
      state: state(),
    });
    assert.equal(assigned.ok, true);
    assert.equal(canDecideOfferEmailSeat(otherKam, "kam", state()), true);
    assert.equal(canDecideOfferEmailSeat(gl, "kam", state()), false);
    assert.equal(canDecideOfferEmailSeat(gl, "geschaeftsleitung", state()), true);
  });

  it("requires a rejection reason and prevents double decisions", () => {
    const missingReason = evaluateDecisionAttempt({
      actor: kam,
      seat: "kam",
      decision: "rejected",
      fingerprint: state().contentFingerprint,
      state: state(),
    });
    assert.equal(missingReason.ok, false);
    if (!missingReason.ok) assert.equal(missingReason.reason, "reason_required");

    const already = evaluateDecisionAttempt({
      actor: kam,
      seat: "kam",
      decision: "approved",
      fingerprint: state().contentFingerprint,
      state: applyDecision({
        state: state(),
        seat: "kam",
        decision: "approved",
        actor: kam,
        actorName: "Max",
        decidedAt: "2026-12-03T11:00:00.000Z",
      }),
    });
    assert.equal(already.ok, false);
    if (!already.ok) assert.equal(already.reason, "already_decided");
  });

  it("invalidates both approvals when the email content changes", () => {
    const approved = applyDecision({
      state: applyDecision({
        state: state(),
        seat: "kam",
        decision: "approved",
        actor: kam,
        actorName: "Max",
        decidedAt: "2026-12-03T11:00:00.000Z",
      }),
      seat: "geschaeftsleitung",
      decision: "approved",
      actor: gl,
      actorName: "Sabine",
      decidedAt: "2026-12-03T12:00:00.000Z",
    });
    const next = fingerprintOfferEmailContent({ ...content, subject: "Geändertes Angebot" });
    const invalidated = applyContentChange(approved, next);
    assert.equal(invalidated.version, 2);
    assert.equal(invalidated.submittedAt, null);
    assert.equal(invalidated.kam.status, "pending");
    assert.equal(invalidated.gl.status, "pending");
    assert.equal(deriveOfferEmailLifecycle(invalidated), "draft");
    assert.equal(
      evaluateSendAttempt({ actor: recruiter, fingerprint: next, state: invalidated }).ok,
      false
    );
  });

  it("blocks send against a stale fingerprint after an edit", () => {
    const approved = applyDecision({
      state: applyDecision({
        state: state(),
        seat: "kam",
        decision: "approved",
        actor: kam,
        actorName: "Max",
        decidedAt: "2026-12-03T11:00:00.000Z",
      }),
      seat: "geschaeftsleitung",
      decision: "approved",
      actor: gl,
      actorName: "Sabine",
      decidedAt: "2026-12-03T12:00:00.000Z",
    });
    const stale = evaluateSendAttempt({
      actor: recruiter,
      fingerprint: "old-fingerprint",
      state: approved,
    });
    assert.equal(stale.ok, false);
    if (!stale.ok) assert.equal(stale.reason, "version_mismatch");
  });

  it("blocks a second send once sentAt is set", () => {
    const approved = applyDecision({
      state: applyDecision({
        state: state(),
        seat: "kam",
        decision: "approved",
        actor: kam,
        actorName: "Max",
        decidedAt: "2026-12-03T11:00:00.000Z",
      }),
      seat: "geschaeftsleitung",
      decision: "approved",
      actor: gl,
      actorName: "Sabine",
      decidedAt: "2026-12-03T12:00:00.000Z",
    });
    const sent = { ...approved, sentAt: "2026-12-03T13:00:00.000Z" };
    const again = evaluateSendAttempt({
      actor: recruiter,
      fingerprint: sent.contentFingerprint,
      state: sent,
    });
    assert.equal(again.ok, false);
    if (!again.ok) assert.equal(again.reason, "already_sent");
    assert.equal(evaluateEditAttempt({ actor: recruiter, state: sent }).ok, false);
  });

  it("resets tracks on resubmit after rejection", () => {
    const rejected = applyDecision({
      state: state(),
      seat: "kam",
      decision: "rejected",
      actor: kam,
      actorName: "Max",
      reason: "Bitte Satz anpassen",
      decidedAt: "2026-12-03T11:00:00.000Z",
    });
    const submitted = applySubmit(rejected, rejected.contentFingerprint, "2026-12-03T14:00:00.000Z");
    assert.equal(submitted.kam.status, "pending");
    assert.equal(submitted.gl.status, "pending");
    assert.equal(deriveOfferEmailLifecycle(submitted), "pending_approval");
  });

  it("admin may decide as management but not as assigned KAM", () => {
    assert.equal(canDecideOfferEmailSeat(admin, "geschaeftsleitung", state()), true);
    assert.equal(canDecideOfferEmailSeat(admin, "kam", state()), false);
    const submit = evaluateSubmitAttempt({
      actor: recruiter,
      content,
      state: state({ submittedAt: null }),
    });
    assert.equal(submit.ok, true);
  });

  it("summarizes list approval including rejection reason", () => {
    const pending = summarizeOfferApprovalForList({
      submittedAt: "2026-12-04T10:00:00.000Z",
      sentAt: null,
      kamStatus: "pending",
      glStatus: "pending",
      kamReason: null,
      glReason: null,
    });
    assert.equal(pending.kind, "pending");
    assert.equal(pending.label, "Freigabe offen");

    const approved = summarizeOfferApprovalForList({
      submittedAt: "2026-12-04T10:00:00.000Z",
      sentAt: null,
      kamStatus: "approved",
      glStatus: "pending",
      kamReason: null,
      glReason: null,
    });
    assert.equal(approved.kind, "approved");
    assert.equal(approved.label, "Freigegeben");

    const rejected = summarizeOfferApprovalForList({
      submittedAt: "2026-12-04T10:00:00.000Z",
      sentAt: null,
      kamStatus: "rejected",
      glStatus: "pending",
      kamReason: "Satz zu niedrig",
      glReason: null,
    });
    assert.equal(rejected.kind, "rejected");
    assert.equal(rejected.reason, "Satz zu niedrig");
    assert.equal(rejected.rejectedSeat, "KAM");
  });
});
