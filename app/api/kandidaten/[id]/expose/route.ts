import {
  handleStaffOriginalDocumentGet,
  handleStaffOriginalDocumentPost,
} from "@/lib/candidate/original-document-route";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  return handleStaffOriginalDocumentGet(params.id, "expose", request);
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  return handleStaffOriginalDocumentPost(request, params.id, "expose");
}
