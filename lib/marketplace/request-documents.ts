import "server-only";

import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { vacancyRequestDocuments } from "@/lib/db/schema";
import { ensureVacancyRequestDocumentsTable } from "@/lib/db/vacancy-request-schema-compat";
import { isDemoMode } from "@/lib/demo/mode";
import { toIsoRequired } from "@/lib/db/crm";
import { assertStaffActor, type StaffUser } from "@/lib/auth";
import {
  assertSafePdfUpload,
  assertStorageUuid,
  buildVacancyRequestStorageKey,
  FileValidationError,
  getConfiguredPrivateBucketName,
  getPrivateDocumentStorage,
} from "@/lib/storage/private-documents";

export const MAX_MARKETPLACE_PDFS = 3;

export type VacancyRequestDocument = {
  id: string;
  vacancyId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

type DemoDoc = VacancyRequestDocument & { storagePath: string };

const globalDemo = globalThis as unknown as {
  __cmsDemoVacancyRequestDocs?: Map<string, DemoDoc>;
};

function demoStore() {
  if (!globalDemo.__cmsDemoVacancyRequestDocs) {
    globalDemo.__cmsDemoVacancyRequestDocs = new Map();
  }
  return globalDemo.__cmsDemoVacancyRequestDocs;
}

export type MarketplacePdfUpload = {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
};

export async function saveVacancyRequestPdfs(vacancyId: string, files: MarketplacePdfUpload[]) {
  if (files.length === 0) return [];
  if (files.length > MAX_MARKETPLACE_PDFS) {
    throw new FileValidationError("Maximal 3 PDF-Dateien.");
  }
  assertStorageUuid(vacancyId, "Anfrage-ID");

  const saved: VacancyRequestDocument[] = [];
  for (const file of files) {
    saved.push(await saveOne(vacancyId, file));
  }
  return saved;
}

async function saveOne(vacancyId: string, input: MarketplacePdfUpload): Promise<VacancyRequestDocument> {
  const validated = assertSafePdfUpload(input);
  const documentId = crypto.randomUUID();
  const storagePath = buildVacancyRequestStorageKey({ vacancyId, documentId });
  const storage = getPrivateDocumentStorage();
  if (!storage.isConfigured()) {
    throw new FileValidationError("Dokumentenspeicher ist nicht konfiguriert.");
  }

  await storage.put({
    key: storagePath,
    body: input.buffer,
    contentType: validated.mimeType,
  });

  const item: VacancyRequestDocument = {
    id: documentId,
    vacancyId,
    fileName: validated.fileName,
    mimeType: validated.mimeType,
    sizeBytes: validated.sizeBytes,
    createdAt: new Date().toISOString(),
  };

  if (isDemoMode()) {
    demoStore().set(documentId, { ...item, storagePath });
    return item;
  }

  await ensureVacancyRequestDocumentsTable();
  try {
    await getDb().insert(vacancyRequestDocuments).values({
      id: documentId,
      vacancyId,
      storageBucket: getConfiguredPrivateBucketName(),
      storagePath,
      fileName: validated.fileName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
    });
  } catch (error) {
    await storage.delete(storagePath).catch(() => undefined);
    throw error;
  }

  return item;
}

export async function listVacancyRequestDocuments(vacancyId: string): Promise<VacancyRequestDocument[]> {
  if (!vacancyId) return [];
  if (isDemoMode()) {
    return [...demoStore().values()]
      .filter((doc) => doc.vacancyId === vacancyId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  await ensureVacancyRequestDocumentsTable();
  const rows = await getDb()
    .select({
      id: vacancyRequestDocuments.id,
      vacancyId: vacancyRequestDocuments.vacancyId,
      fileName: vacancyRequestDocuments.fileName,
      mimeType: vacancyRequestDocuments.mimeType,
      sizeBytes: vacancyRequestDocuments.sizeBytes,
      createdAt: vacancyRequestDocuments.createdAt,
    })
    .from(vacancyRequestDocuments)
    .where(eq(vacancyRequestDocuments.vacancyId, vacancyId))
    .orderBy(desc(vacancyRequestDocuments.createdAt));

  return rows.map((row) => ({
    ...row,
    createdAt: toIsoRequired(row.createdAt),
  }));
}

export async function getVacancyRequestDocumentAccess(staff: StaffUser, documentId: string) {
  assertStaffActor(staff);
  assertStorageUuid(documentId, "Dokument-ID");
  const storage = getPrivateDocumentStorage();

  if (isDemoMode()) {
    const item = demoStore().get(documentId);
    if (!item) return null;
    const file = await storage.get(item.storagePath);
    if (!file) return null;
    return { ...file, fileName: item.fileName };
  }

  await ensureVacancyRequestDocumentsTable();
  const [row] = await getDb()
    .select({
      fileName: vacancyRequestDocuments.fileName,
      storagePath: vacancyRequestDocuments.storagePath,
    })
    .from(vacancyRequestDocuments)
    .where(eq(vacancyRequestDocuments.id, documentId))
    .limit(1);

  if (!row) return null;
  const file = await storage.get(row.storagePath);
  if (!file) return null;
  return { ...file, fileName: row.fileName };
}

export async function readMarketplacePdfFiles(formData: FormData): Promise<MarketplacePdfUpload[]> {
  const files: File[] = [];
  for (const entry of formData.getAll("pdfs")) {
    if (entry instanceof File && entry.size > 0) files.push(entry);
  }
  if (files.length > MAX_MARKETPLACE_PDFS) {
    throw new FileValidationError("Maximal 3 PDF-Dateien.");
  }
  return Promise.all(
    files.map(async (file) => ({
      buffer: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type || "application/pdf",
      fileName: file.name,
      sizeBytes: file.size,
    }))
  );
}
