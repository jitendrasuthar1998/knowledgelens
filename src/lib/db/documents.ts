import { query, initializeDatabase } from "./index";
import { DocumentMetadata, DocumentChunk } from "@/types/document";

export type DocumentPurpose = "chat" | "widget";

export interface RetrievedChunk extends DocumentChunk {
  similarityScore: number;
}

/**
 * Inserts a document and all its chunks with their vector embeddings in a single transaction.
 */
export async function saveDocumentWithVectors(
  document: DocumentMetadata,
  chunks: DocumentChunk[],
  embeddings: number[][],
  userId: string,
  purpose: DocumentPurpose = "chat"
): Promise<void> {
  await initializeDatabase();

  if (chunks.length !== embeddings.length) {
    throw new Error(
      `Chunk and embedding count mismatch: ${chunks.length} chunks vs ${embeddings.length} embeddings.`
    );
  }

  // 1. Insert document record scoped to userId and purpose ('chat' | 'widget')
  await query(
    `
    INSERT INTO documents (id, user_id, name, size, page_count, chunk_count, extracted_characters, purpose, uploaded_at)
    VALUES ($1, $2::UUID, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      name = EXCLUDED.name,
      size = EXCLUDED.size,
      page_count = EXCLUDED.page_count,
      chunk_count = EXCLUDED.chunk_count,
      extracted_characters = EXCLUDED.extracted_characters,
      purpose = EXCLUDED.purpose,
      uploaded_at = EXCLUDED.uploaded_at;
  `,
    [
      document.id,
      userId,
      document.name,
      document.size,
      document.pageCount,
      document.chunkCount,
      document.extractedCharacters,
      purpose,
      document.uploadedAt,
    ]
  );

  // 2. Batch insert chunks with vector embeddings
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const embedding = embeddings[i];
    const vectorString = `[${embedding.join(",")}]`;

    await query(
      `
      INSERT INTO document_chunks (
        id, document_id, document_name, chunk_index, content, 
        page_number, character_count, token_estimate, embedding
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::vector)
      ON CONFLICT (id) DO NOTHING;
    `,
      [
        chunk.id,
        chunk.documentId,
        chunk.documentName,
        chunk.chunkIndex,
        chunk.content,
        chunk.pageNumber,
        chunk.characterCount,
        chunk.tokenEstimate,
        vectorString,
      ]
    );
  }
}

/**
 * Performs Cosine Similarity Vector Search using pgvector's <=> distance operator.
 * Returns the Top-K most semantically relevant chunks with their similarity score (0.0 to 1.0).
 *
 * NOTE: Does NOT call initializeDatabase() — the schema is already set up in Supabase.
 * initializeDatabase() is only needed during document upload (saveDocumentWithVectors).
 */
export async function searchSimilarChunks(
  queryEmbedding: number[],
  topK = 5,
  documentId?: string,
  minSimilarity = 0,
  userId?: string,
  purpose?: DocumentPurpose
): Promise<RetrievedChunk[]> {
  // Skip initializeDatabase() here — schema is already set up in Supabase.
  // Calling it on every RAG request causes DDL timeout on cold connections.
  const vectorString = `[${queryEmbedding.join(",")}]`;

  const sql = `
    SELECT
      dc.id,
      dc.document_id AS "documentId",
      dc.document_name AS "documentName",
      dc.chunk_index AS "chunkIndex",
      dc.content,
      dc.page_number AS "pageNumber",
      dc.character_count AS "characterCount",
      dc.token_estimate AS "tokenEstimate",
      1 - (dc.embedding <=> $1::vector) AS "similarityScore"
    FROM document_chunks dc
    INNER JOIN documents d ON d.id = dc.document_id
    WHERE ($2::UUID IS NULL OR dc.document_id = $2::UUID)
      AND ($4::UUID IS NULL OR d.user_id = $4::UUID)
      AND ($5::TEXT IS NULL OR COALESCE(d.purpose, 'chat') = $5::TEXT)
    ORDER BY dc.embedding <=> $1::vector
    LIMIT $3;
  `;

  const result = await query<{
    id: string;
    documentId: string;
    documentName: string;
    chunkIndex: number;
    content: string;
    pageNumber: number;
    characterCount: number;
    tokenEstimate: number;
    similarityScore: string | number;
}> (sql, [vectorString, documentId || null, topK, userId || null, purpose || null]);

return result.rows
  .map((row) => ({
    ...row,
    similarityScore: parseFloat(String(row.similarityScore)),
  }))
  .filter((chunk) => chunk.similarityScore >= minSimilarity);
}

/**
 * Lists all uploaded documents for a specific user ordered by most recent first.
 */
  export async function listDocuments(
    userId: string,
    purpose: DocumentPurpose = "chat"
  ): Promise<DocumentMetadata[]> {
    const result = await query<{
      id: string;
      name: string;
      size: number;
      pageCount: number;
      chunkCount: number;
      extractedCharacters: number;
      uploadedAt: Date | string;
    }>(
      `
    SELECT
      id,
      name,
      size,
      page_count AS "pageCount",
      chunk_count AS "chunkCount",
      extracted_characters AS "extractedCharacters",
      uploaded_at AS "uploadedAt"
    FROM documents
    WHERE user_id = $1::UUID
      AND COALESCE(purpose, 'chat') = $2::TEXT
    ORDER BY uploaded_at DESC;
        `,
    [userId, purpose]
  );

  return result.rows.map((row) => ({
    ...row,
    uploadedAt:
      row.uploadedAt instanceof Date
        ? row.uploadedAt.toISOString()
        : String(row.uploadedAt),
  }));
}

/**
 * Retrieves a single document's metadata by ID, enforcing user_id ownership.
 */
export async function getDocumentById(
  documentId: string,
  userId: string
): Promise<DocumentMetadata | null> {
  const result = await query<{
    id: string;
    name: string;
    size: number;
    pageCount: number;
    chunkCount: number;
    extractedCharacters: number;
    uploadedAt: Date | string;
  }>(
    `
    SELECT
      id,
      name,
      size,
      page_count AS "pageCount",
      chunk_count AS "chunkCount",
      extracted_characters AS "extractedCharacters",
      uploaded_at AS "uploadedAt"
    FROM documents
    WHERE id = $1::UUID AND user_id = $2:: UUID;
    `,
    [documentId, userId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    ...row,
    uploadedAt:
      row.uploadedAt instanceof Date
        ? row.uploadedAt.toISOString()
        : String(row.uploadedAt),
  };
}

/**
 * Retrieves all chunks for a user-owned document ordered by chunk_index.
 */
export async function getDocumentChunks(
  documentId: string,
  userId: string
): Promise<DocumentChunk[]> {
  const result = await query<DocumentChunk>(
    `
    SELECT
    dc.id,
      dc.document_id AS "documentId",
        dc.document_name AS "documentName",
          dc.chunk_index AS "chunkIndex",
            dc.content,
            dc.page_number AS "pageNumber",
              dc.character_count AS "characterCount",
                dc.token_estimate AS "tokenEstimate"
    FROM document_chunks dc
    INNER JOIN documents d ON d.id = dc.document_id
    WHERE dc.document_id = $1::UUID AND d.user_id = $2:: UUID
    ORDER BY dc.chunk_index ASC;
    `,
    [documentId, userId]
  );

  return result.rows;
}

/**
 * Deletes a user-owned document and cascades deletion of its vector chunks.
 * Returns true if a document was deleted, false if not found or not owned.
 */
export async function deleteDocument(
  documentId: string,
  userId: string
): Promise<boolean> {
  const result = await query<{ id: string }>(
    "DELETE FROM documents WHERE id = $1::UUID AND user_id = $2::UUID RETURNING id",
    [documentId, userId]
  );
  return result.rows.length > 0;
}

