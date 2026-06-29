import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { saveVersionSchema } from '@/lib/utils/validation';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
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

  const versions = await prisma.documentVersion.findMany({
    where: { documentId: id },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return NextResponse.json({ success: true, data: versions });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const collaborator = await prisma.collaborator.findUnique({
    where: { documentId_userId: { documentId: id, userId: session.user.id } },
  });
  if (!collaborator || collaborator.role === 'VIEWER') {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const parsed = saveVersionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  const [version] = await prisma.$transaction([
    prisma.documentVersion.create({
      data: {
        documentId: id,
        snapshot: JSON.stringify(parsed.data.snapshot),
        createdBy: session.user.id,
      },
    }),
    prisma.document.update({
      where: { id },
      data: { currentVersion: { increment: 1 }, updatedAt: new Date() },
    }),
  ]);

  return NextResponse.json({ success: true, data: version });
}
