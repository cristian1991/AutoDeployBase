import { NextResponse } from 'next/server';
import { indexDocuments, deleteDocument } from '@/lib/search/indexer';

export async function POST(request: Request) {
  try {
    const { index, documents } = await request.json();

    if (!index || !documents || !Array.isArray(documents)) {
      return NextResponse.json(
        { error: 'index and documents array required' },
        { status: 400 }
      );
    }

    await indexDocuments(index, documents);

    return NextResponse.json({
      success: true,
      indexed: documents.length
    });
  } catch (error) {
    console.error('Indexing error:', error);
    return NextResponse.json(
      { error: 'Indexing failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { index, id } = await request.json();

    if (!index || !id) {
      return NextResponse.json(
        { error: 'index and id required' },
        { status: 400 }
      );
    }

    await deleteDocument(index, id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete error:', error);
    return NextResponse.json(
      { error: 'Delete failed' },
      { status: 500 }
    );
  }
}
