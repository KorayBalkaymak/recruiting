/** Next.js control errors must not be swallowed — catching them breaks client navigation. */
export function isNextRuntimeControlError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const digest = "digest" in error ? (error as { digest?: unknown }).digest : undefined;
  if (typeof digest === "string") {
    if (digest.startsWith("NEXT_") || digest === "DYNAMIC_SERVER_USAGE") return true;
  }
  return error instanceof Error && error.message.includes("Dynamic server usage");
}
