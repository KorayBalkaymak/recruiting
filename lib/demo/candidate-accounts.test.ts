import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDemoCandidateAccount,
  findDemoCandidateByAccountId,
  getDemoCandidateAccounts,
  removeDemoCandidateAccount,
} from "./candidate-accounts.ts";

describe("demo candidate account removal", () => {
  it("drops a registered account so it can no longer be found", () => {
    const accountId = "acc-delete-test";
    addDemoCandidateAccount({
      accountId,
      candidateId: "cand-delete-test",
      email: "delete-me@example.com",
      password: "demo1234",
      fullName: "Delete Me",
      firstName: "Delete",
      lastName: "Me",
    });
    assert.ok(findDemoCandidateByAccountId(accountId));
    removeDemoCandidateAccount(accountId);
    assert.equal(findDemoCandidateByAccountId(accountId), null);
    assert.equal(
      getDemoCandidateAccounts().some((account) => account.accountId === accountId),
      false
    );
  });
});
