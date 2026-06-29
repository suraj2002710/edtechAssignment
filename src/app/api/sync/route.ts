import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { operationBatchSchema, MAX_PAYLOAD_SIZE } from '@/lib/utils/validation';

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  // Check payload size
  const contentLength = req.headers.get('content-length');
  if (contentLength && parseInt(contentLength) > MAX_PAYLOAD_SIZE) {
    return NextResponse.json({ success: false, error: 'Payload too large' }, { status: 413 });
  }

  const body = await req.json();
  const parsed = operationBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'Invalid payload', details: parsed.error.issues }, { status: 400 });
  }

  const { documentId, operations } = parsed.data;

  // Verify access
  const collaborator = await prisma.collaborator.findUnique({
    where: { documentId_userId: { documentId, userId: session.user.id } },
  });
  if (!collaborator) {
    return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  }
  if (collaborator.role === 'VIEWER') {
    return NextResponse.json({ success: false, error: 'Viewers cannot push updates' }, { status: 403 });
  }

  // Process operations in a transaction
  const result = await prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new Error('Document not found');

    let currentVersion = doc.currentVersion;
    const createdOps = [];

    for (const op of operations) {
      // Check for duplicates
      const existing = await tx.documentOperation.findUnique({
        where: { documentId_id: { documentId, id: op.id } },
      });
      if (existing) continue;

      currentVersion++;

      const created = await tx.documentOperation.create({
        data: {
          id: op.id,
          documentId,
          clientId: op.clientId,
          version: currentVersion,
          operationType: op.operationType,
          payload: JSON.stringify(op.payload),
          timestamp: new Date(op.timestamp),
        },
      });
      createdOps.push(created);
    }

    await tx.document.update({
      where: { id: documentId },
      data: { currentVersion, updatedAt: new Date() },
    });

    return { version: currentVersion, operationsApplied: createdOps.length };
  });

  return NextResponse.json({ success: true, data: result });
}
