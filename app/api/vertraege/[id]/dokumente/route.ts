import { NextResponse } from "next/server";
import { requireStaff, toAuthHttpError } from "@/lib/auth";
import { uploadContractDocument } from "@/lib/contracts/contract-documents";
import { FileValidationError } from "@/lib/storage/private-documents";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const staff = await requireStaff();
    const { RATE_LIMITS, enforceRateLimit, clientIpFromHeaders, rateLimitKey } = await import(
      "@/lib/security/rate-limit"
    );
    const uploadLimit = await enforceRateLimit(
      rateLimitKey({
        action: "contract_doc_upload",
        ip: clientIpFromHeaders(request.headers),
        email: staff.email,
      }),
      RATE_LIMITS.cvUpload
    );
    if (!uploadLimit.ok) {
      return NextResponse.json(
        { error: "Zu viele Uploads. Bitte später erneut versuchen." },
        {
          status: 429,
          headers: { "Retry-After": String(uploadLimit.retryAfterSeconds) },
        }
      );
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Keine Datei übermittelt." }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadContractDocument(staff, params.id, {
      buffer,
      mimeType: file.type || "application/octet-stream",
      fileName: file.name,
      sizeBytes: file.size,
    });
    return NextResponse.json({ ok: true, document: result });
  } catch (error) {
    const authError = toAuthHttpError(error);
    if (authError) {
      return NextResponse.json(
        { error: authError.message },
        { status: authError.code === "UNAUTHENTICATED" ? 401 : 403 }
      );
    }
    if (error instanceof FileValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload fehlgeschlagen." },
      { status: 400 }
    );
  }
}
