/**
 * Search Indexer
 * Utilities for indexing documents
 */

import { getProvider } from './providers';

export interface IndexableDocument {
  id: string;
  [key: string]: any;
}

export async function indexDocument(
  index: string,
  document: IndexableDocument
): Promise<void> {
  const provider = getProvider();
  await provider.indexDocuments(index, [document]);
}

export async function indexDocuments(
  index: string,
  documents: IndexableDocument[]
): Promise<void> {
  const provider = getProvider();
  await provider.indexDocuments(index, documents);
}

export async function updateDocument(
  index: string,
  id: string,
  document: Partial<IndexableDocument>
): Promise<void> {
  const provider = getProvider();
  await provider.updateDocument(index, id, document);
}

export async function deleteDocument(
  index: string,
  id: string
): Promise<void> {
  const provider = getProvider();
  await provider.deleteDocument(index, id);
}

export async function clearIndex(index: string): Promise<void> {
  const provider = getProvider();
  await provider.clearIndex(index);
}

export async function createIndex(
  index: string,
  settings?: {
    searchableAttributes?: string[];
    filterableAttributes?: string[];
    sortableAttributes?: string[];
  }
): Promise<void> {
  const provider = getProvider();
  await provider.createIndex(index, settings);
}
