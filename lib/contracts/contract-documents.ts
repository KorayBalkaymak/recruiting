import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { contractDocuments, contracts } from "@/lib/db/schema";
import { ensureContractDocumentsTable } from "@/lib/db/contract-schema-compat";
import { isDemoMode } from "@/lib/demo/mode";
import { toIsoRequired } from "@/lib/db/crm";
import type { StaffUser } from "@/lib/auth";
import { assertStaffActor } from "@/lib/auth";
import {
  assertSafeCvUpload,
  buildContractStorageKey,
  FileValidationError,
  getConfiguredPrivateBucketName,
  getPrivateDocumentStorage,
} from "@/lib/storage/private-documents";
import type { ContractDocumentListItem } from "./types";

export type { ContractDocumentListItem } from "./types";

export const MAX_CONTRACT_DOCUMENTS = 30;

type DemoContractDoc = ContractDocumentListItem & { storagePath: string };

const globalDemo = globalThis as unknown as {
  __cmsDemoContractDocs?: Map<string, DemoContractDoc>;
};

function demoStore() {
  if (!globalDemo.__cmsDemoContractDocs) globalDemo.__cmsDemoContractDocs = new Map();
  return globalDemo.__cmsDemoContractDocs;
}

async function assertContractExists(contractId: string) {
  const db = getDb();
  const [row] = await db
    .select({ id: contracts.id })
    .from(contracts)
    .where(eq(contracts.id, contractId))
    .limit(1);
  if (!row) throw new FileValidationError("Vertrag nicht gefunden.");
}

export async function listContractDocuments(contractId: string): Promise<ContractDocumentListItem[]> {
  if (isDemoMode()) {
    return [...demoStore().values()]
      .filter((doc) => doc.contractId === contractId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  await ensureContractDocumentsTable();
  const db = getDb();
  const rows = await db
    .select({
      id: contractDocuments.id,
      contractId: contractDocuments.contractId,
      fileName: contractDocuments.fileName,
      mimeType: contractDocuments.mimeType,
      sizeBytes: contractDocuments.sizeBytes,
      createdAt: contractDocuments.createdAt,
    })
    .from(contractDocuments)
    .where(eq(contractDocuments.contractId, contractId))
    .orderBy(desc(contractDocuments.createdAt));

  return rows.map((row) => ({
    ...row,
    createdAt: toIsoRequired(row.createdAt),
  }));
}

export async function listContractDocumentsByIds(
  contractIds: string[]
): Promise<Record<string, ContractDocumentListItem[]>> {
  const grouped: Record<string, ContractDocumentListItem[]> = {};
  for (const id of contractIds) grouped[id] = [];
  if (contractIds.length === 0) return grouped;

  if (isDemoMode()) {
    for (const doc of demoStore().values()) {
      if (!grouped[doc.contractId]) continue;
      grouped[doc.contractId].push(doc);
    }
    for (const id of contractIds) {
      grouped[id].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return grouped;
  }

  await ensureContractDocumentsTable();
  const db = getDb();
  const rows = await db
    .select({
      id: contractDocuments.id,
      contractId: contractDocuments.contractId,
      fileName: contractDocuments.fileName,
      mimeType: contractDocuments.mimeType,
      sizeBytes: contractDocuments.sizeBytes,
      createdAt: contractDocuments.createdAt,
    })
    .from(contractDocuments)
    .where(inArray(contractDocuments.contractId, contractIds))
    .orderBy(desc(contractDocuments.createdAt));

  for (const row of rows) {
    grouped[row.contractId]?.push({
      ...row,
      createdAt: toIsoRequired(row.createdAt),
    });
  }
  return grouped;
}

export async function uploadContractDocument(
  staff: StaffUser,
  contractId: string,
  input: { buffer: Buffer; mimeType: string; fileName: string; sizeBytes: number }
) {
  assertStaffActor(staff);
  const validated = assertSafeCvUpload(input);
  const documentId = crypto.randomUUID();
  const storagePath = buildContractStorageKey({ contractId, documentId });
  const storage = getPrivateDocumentStorage();
  if (!storage.isConfigured()) {
    throw new FileValidationError("Dokumentenspeicher ist nicht konfiguriert.");
  }

  if (isDemoMode()) {
    const existing = [...demoStore().values()].filter((doc) => doc.contractId === contractId);
    if (existing.length >= MAX_CONTRACT_DOCUMENTS) {
      throw new FileValidationError("Maximale Anzahl an Vertragsdokumenten erreicht.");
    }
    await storage.put({
      key: storagePath,
      body: input.buffer,
      contentType: validated.mimeType,
    });
    const item: DemoContractDoc = {
      id: documentId,
      contractId,
      fileName: validated.fileName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      createdAt: new Date().toISOString(),
      storagePath,
    };
    demoStore().set(documentId, item);
    return item;
  }

  await ensureContractDocumentsTable();
  await assertContractExists(contractId);

  const db = getDb();
  const existing = await db
    .select({ id: contractDocuments.id })
    .from(contractDocuments)
    .where(eq(contractDocuments.contractId, contractId));
  if (existing.length >= MAX_CONTRACT_DOCUMENTS) {
    throw new FileValidationError("Maximale Anzahl an Vertragsdokumenten erreicht.");
  }

  await storage.put({
    key: storagePath,
    body: input.buffer,
    contentType: validated.mimeType,
  });

  try {
    await db.insert(contractDocuments).values({
      id: documentId,
      contractId,
      storageBucket: getConfiguredPrivateBucketName(),
      storagePath,
      fileName: validated.fileName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      uploadedByProfileId: staff.id,
    });
  } catch (error) {
    await storage.delete(storagePath).catch(() => undefined);
    throw error;
  }

  return {
    id: documentId,
    contractId,
    fileName: validated.fileName,
    mimeType: validated.mimeType,
    sizeBytes: validated.sizeBytes,
    createdAt: new Date().toISOString(),
  };
}

export async function getContractDocumentAccess(staff: StaffUser, contractId: string, documentId: string) {
  assertStaffActor(staff);
  const storage = getPrivateDocumentStorage();

  if (isDemoMode()) {
    const meta = demoStore().get(documentId);
    if (!meta || meta.contractId !== contractId) return null;
    const file = await storage.get(meta.storagePath);
    if (!file) return null;
    return { ...file, fileName: meta.fileName };
  }

  await ensureContractDocumentsTable();
  const db = getDb();
  const [row] = await db
    .select({
      fileName: contractDocuments.fileName,
      storagePath: contractDocuments.storagePath,
    })
    .from(contractDocuments)
    .where(and(eq(contractDocuments.id, documentId), eq(contractDocuments.contractId, contractId)))
    .limit(1);
  if (!row) return null;
  const file = await storage.get(row.storagePath);
  if (!file) return null;
  return { ...file, fileName: row.fileName };
}

export async function deleteContractDocument(staff: StaffUser, contractId: string, documentId: string) {
  assertStaffActor(staff);
  const storage = getPrivateDocumentStorage();

  if (isDemoMode()) {
    const meta = demoStore().get(documentId);
    if (!meta || meta.contractId !== contractId) {
      throw new FileValidationError("Dokument nicht gefunden.");
    }
    await storage.delete(meta.storagePath);
    demoStore().delete(documentId);
    return;
  }

  await ensureContractDocumentsTable();
  const db = getDb();
  const [row] = await db
    .select({ storagePath: contractDocuments.storagePath })
    .from(contractDocuments)
    .where(and(eq(contractDocuments.id, documentId), eq(contractDocuments.contractId, contractId)))
    .limit(1);
  if (!row) throw new FileValidationError("Dokument nicht gefunden.");

  await db
    .delete(contractDocuments)
    .where(and(eq(contractDocuments.id, documentId), eq(contractDocuments.contractId, contractId)));
  await storage.delete(row.storagePath);
}
