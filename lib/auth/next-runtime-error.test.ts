import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isNextRuntimeControlError } from "./next-runtime-error.ts";

describe("isNextRuntimeControlError", () => {
  it("rethrows Next control errors, not ordinary failures", () => {
    assert.equal(isNextRuntimeControlError(new Error("BETTER_AUTH_SECRET fehlt")), false);
    assert.equal(
      isNextRuntimeControlError(Object.assign(new Error("redirect"), { digest: "NEXT_REDIRECT;replace;/x" })),
      true
    );
    assert.equal(
      isNextRuntimeControlError(Object.assign(new Error("Dynamic server usage: cookies"), { digest: "DYNAMIC_SERVER_USAGE" })),
      true
    );
  });
});
