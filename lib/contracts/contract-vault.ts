import "server-only";

import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { contractVaultDocuments } from "@/lib/db/schema";
import { ensureContractVaultTable } from "@/lib/db/contract-schema-compat";
import { isDemoMode } from "@/lib/demo/mode";
import { toIsoRequired } from "@/lib/db/crm";
import type { StaffUser } from "@/lib/auth";
import { assertStaffActor } from "@/lib/auth";
import {
  assertSafeCvUpload,
  buildContractVaultStorageKey,
  FileValidationError,
  getConfiguredPrivateBucketName,
  getPrivateDocumentStorage,
} from "@/lib/storage/private-documents";
import type { ContractVaultDocument } from "./types";

export type { ContractVaultDocument } from "./types";

export const MAX_VAULT_DOCUMENTS = 50;

type DemoVaultDoc = ContractVaultDocument & { storagePath: string };

const globalDemo = globalThis as unknown as {
  __cmsDemoContractVault?: Map<string, DemoVaultDoc>;
};

function demoStore() {
  if (!globalDemo.__cmsDemoContractVault) globalDemo.__cmsDemoContractVault = new Map();
  return globalDemo.__cmsDemoContractVault;
}

export async function listContractVaultDocuments(): Promise<ContractVaultDocument[]> {
  if (isDemoMode()) {
    return [...demoStore().values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  await ensureContractVaultTable();
  const rows = await getDb()
    .select({
      id: contractVaultDocuments.id,
      fileName: contractVaultDocuments.fileName,
      mimeType: contractVaultDocuments.mimeType,
      sizeBytes: contractVaultDocuments.sizeBytes,
      createdAt: contractVaultDocuments.createdAt,
    })
    .from(contractVaultDocuments)
    .orderBy(desc(contractVaultDocuments.createdAt));

  return rows.map((row) => ({
    ...row,
    createdAt: toIsoRequired(row.createdAt),
  }));
}

export async function uploadContractVaultDocument(
  staff: StaffUser,
  input: { buffer: Buffer; mimeType: string; fileName: string; sizeBytes: number }
) {
  assertStaffActor(staff);
  const validated = assertSafeCvUpload(input);
  const documentId = crypto.randomUUID();
  const storagePath = buildContractVaultStorageKey(documentId);
  const storage = getPrivateDocumentStorage();
  if (!storage.isConfigured()) {
    throw new FileValidationError("Dokumentenspeicher ist nicht konfiguriert.");
  }

  if (isDemoMode()) {
    if (demoStore().size >= MAX_VAULT_DOCUMENTS) {
      throw new FileValidationError("Maximale Anzahl an Dokumenten erreicht.");
    }
    await storage.put({
      key: storagePath,
      body: input.buffer,
      contentType: validated.mimeType,
    });
    const item: DemoVaultDoc = {
      id: documentId,
      fileName: validated.fileName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      createdAt: new Date().toISOString(),
      storagePath,
    };
    demoStore().set(documentId, item);
    return item;
  }

  await ensureContractVaultTable();
  const db = getDb();
  const existing = await db.select({ id: contractVaultDocuments.id }).from(contractVaultDocuments);
  if (existing.length >= MAX_VAULT_DOCUMENTS) {
    throw new FileValidationError("Maximale Anzahl an Dokumenten erreicht.");
  }

  await storage.put({
    key: storagePath,
    body: input.buffer,
    contentType: validated.mimeType,
  });

  try {
    await db.insert(contractVaultDocuments).values({
      id: documentId,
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
    fileName: validated.fileName,
    mimeType: validated.mimeType,
    sizeBytes: validated.sizeBytes,
    createdAt: new Date().toISOString(),
  };
}

export async function getContractVaultDocumentAccess(staff: StaffUser, documentId: string) {
  assertStaffActor(staff);
  const storage = getPrivateDocumentStorage();

  if (isDemoMode()) {
    const meta = demoStore().get(documentId);
    if (!meta) return null;
    const file = await storage.get(meta.storagePath);
    if (!file) return null;
    return { ...file, fileName: meta.fileName };
  }

  await ensureContractVaultTable();
  const [row] = await getDb()
    .select({
      fileName: contractVaultDocuments.fileName,
      storagePath: contractVaultDocuments.storagePath,
    })
    .from(contractVaultDocuments)
    .where(eq(contractVaultDocuments.id, documentId))
    .limit(1);
  if (!row) return null;
  const file = await storage.get(row.storagePath);
  if (!file) return null;
  return { ...file, fileName: row.fileName };
}

export async function deleteContractVaultDocument(staff: StaffUser, documentId: string) {
  assertStaffActor(staff);
  const storage = getPrivateDocumentStorage();

  if (isDemoMode()) {
    const meta = demoStore().get(documentId);
    if (!meta) throw new FileValidationError("Dokument nicht gefunden.");
    await storage.delete(meta.storagePath);
    demoStore().delete(documentId);
    return;
  }

  await ensureContractVaultTable();
  const db = getDb();
  const [row] = await db
    .select({ storagePath: contractVaultDocuments.storagePath })
    .from(contractVaultDocuments)
    .where(eq(contractVaultDocuments.id, documentId))
    .limit(1);
  if (!row) throw new FileValidationError("Dokument nicht gefunden.");

  await db.delete(contractVaultDocuments).where(eq(contractVaultDocuments.id, documentId));
  await storage.delete(row.storagePath);
}
