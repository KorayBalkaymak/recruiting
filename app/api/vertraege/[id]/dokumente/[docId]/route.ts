import { NextResponse } from "next/server";
import { requireStaff, toAuthHttpError } from "@/lib/auth";
import {
  deleteContractDocument,
  getContractDocumentAccess,
} from "@/lib/contracts/contract-documents";
import {
  contentDispositionAttachment,
  FileValidationError,
} from "@/lib/storage/private-documents";

export async function GET(
  _request: Request,
  { params }: { params: { id: string; docId: string } }
) {
  try {
    const staff = await requireStaff();
    const file = await getContractDocumentAccess(staff, params.id, params.docId);
    if (!file) {
      return NextResponse.json({ error: "Dokument nicht gefunden." }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(file.body), {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": contentDispositionAttachment(file.fileName),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const authError = toAuthHttpError(error);
    if (authError) {
      return NextResponse.json(
        { error: authError.message },
        { status: authError.code === "UNAUTHENTICATED" ? 401 : 403 }
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Download fehlgeschlagen." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string; docId: string } }
) {
  try {
    const staff = await requireStaff();
    await deleteContractDocument(staff, params.id, params.docId);
    return NextResponse.json({ ok: true });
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
      { error: error instanceof Error ? error.message : "Löschen fehlgeschlagen." },
      { status: 400 }
    );
  }
}
