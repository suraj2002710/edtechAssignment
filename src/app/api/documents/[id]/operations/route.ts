import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const collaborator = await prisma.collaborator.findUnique({
    where: { documentId_userId: { documentId: id, userId: session.user.id } },
  });
  if (!collaborator) {
    return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const sinceVersion = parseInt(searchParams.get('since') || '0', 10);

  const operations = await prisma.documentOperation.findMany({
    where: { documentId: id, version: { gt: sinceVersion } },
    orderBy: [{ timestamp: 'asc' }, { clientId: 'asc' }],
  });

  return NextResponse.json({ success: true, data: operations });
}
