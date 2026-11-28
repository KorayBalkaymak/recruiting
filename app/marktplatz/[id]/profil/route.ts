import { NextResponse } from "next/server";
import { getPublicApprovedExpose } from "@/lib/candidate/cv-upload";
import { contentDispositionAttachment } from "@/lib/storage/private-documents";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const file = await getPublicApprovedExpose(params.id);
  if (!file) {
    return NextResponse.json({ error: "Profil nicht verfügbar." }, { status: 404 });
  }

  const preview = new URL(request.url).searchParams.get("preview") === "1";
  const disposition = preview
    ? contentDispositionAttachment(file.fileName).replace("attachment;", "inline;")
    : contentDispositionAttachment(file.fileName);

  return new NextResponse(new Uint8Array(file.body), {
    headers: {
      "Content-Type": file.contentType || "application/pdf",
      "Content-Disposition": disposition,
      "Cache-Control": "private, no-store",
    },
  });
}
