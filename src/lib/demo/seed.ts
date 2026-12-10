import { initializeDatabase } from "@/lib/db";
import { createUser, findUserByEmail, PublicUser } from "@/lib/db/users";
import { listDocuments, saveDocumentWithVectors } from "@/lib/db/documents";
import { hashPassword } from "@/lib/auth/password";
import { generateBatchEmbeddings } from "@/lib/ai/embeddings";
import { DocumentChunk, DocumentMetadata } from "@/types/document";

export const DEMO_USER_EMAIL = "demo@knowledgelens.app";
export const DEMO_DOCUMENT_NAME = "Employee_Handbook_2026.pdf";

export function isDemoEmail(email: string): boolean {
  return email.trim().toLowerCase() === DEMO_USER_EMAIL;
}

const SAMPLE_PAGES: Array<{ pageNumber: number; content: string }> = [
  {
    pageNumber: 1,
    content:
      "KnowledgeLens Corp — Employee Handbook 2026. Welcome to KnowledgeLens Corp. This handbook outlines our remote work policies, annual stipends, parental leave, and security standards for all full-time team members.",
  },
  {
    pageNumber: 2,
    content:
      "Section 2.4 — Remote Work & Core Hours: KnowledgeLens operates remote-first. Team members are expected to be available during core collaboration hours from 11:00 AM to 3:00 PM IST (UTC+5:30) for synchronous standups and design reviews.",
  },
  {
    pageNumber: 3,
    content:
      "Section 4.2 — Learning & Home-Office Benefits: Full-time employees receive up to $1,000 per year for home-office equipment (desk, ergonomic chair, monitor, or lighting). An additional $750 annual learning budget covers technical courses, books, and conferences. Receipts must be submitted in the finance portal within 30 days of purchase.",
  },
  {
    pageNumber: 4,
    content:
      "Section 6.1 — Parental Leave: Primary and secondary caregivers are eligible for 16 weeks of fully paid parental leave. Please notify your manager and People Ops at least 30 calendar days prior to your expected leave start date. Emergency or medical exceptions are handled case-by-case.",
  },
];

/**
 * Ensures the shared recruiter demo account and sample handbook PDF exist in PostgreSQL + pgvector.
 */
export async function ensureDemoAccountAndDocument(): Promise<{
  user: PublicUser;
  demoDocumentId: string;
}> {
  await initializeDatabase();

  let demoUser: PublicUser | null = await findUserByEmail(DEMO_USER_EMAIL);
  if (!demoUser) {
    const randomPasswordHash = await hashPassword(
      crypto.randomUUID() + crypto.randomUUID()
    );
    demoUser = await createUser({
      name: "Recruiter Demo",
      email: DEMO_USER_EMAIL,
      passwordHash: randomPasswordHash,
    });
  }

  const existingDocs = await listDocuments(demoUser.id);
  const existingSample = existingDocs.find(
    (d) => d.name === DEMO_DOCUMENT_NAME
  );
  if (existingSample) {
    return { user: demoUser, demoDocumentId: existingSample.id };
  }

  const documentId = crypto.randomUUID();
  const totalCharacters = SAMPLE_PAGES.reduce(
    (sum, p) => sum + p.content.length,
    0
  );

  const chunks: DocumentChunk[] = SAMPLE_PAGES.map((page, idx) => ({
    id: crypto.randomUUID(),
    documentId,
    documentName: DEMO_DOCUMENT_NAME,
    chunkIndex: idx,
    content: page.content,
    pageNumber: page.pageNumber,
    characterCount: page.content.length,
    tokenEstimate: Math.ceil(page.content.length / 4),
  }));

  const documentMetadata: DocumentMetadata = {
    id: documentId,
    name: DEMO_DOCUMENT_NAME,
    size: 2_671,
    pageCount: 4,
    uploadedAt: new Date().toISOString(),
    chunkCount: chunks.length,
    extractedCharacters: totalCharacters,
  };

  const embeddings = await generateBatchEmbeddings(
    chunks.map((c) => c.content)
  );
  await saveDocumentWithVectors(
    documentMetadata,
    chunks,
    embeddings,
    demoUser.id
  );

  return { user: demoUser, demoDocumentId: documentId };
}

