import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { updateDocumentSchema } from '@/lib/utils/validation';

type RouteContext = { params: Promise<{ id: string }> };

async function getCollaborator(documentId: string, userId: string) {
  return prisma.collaborator.findUnique({
    where: { documentId_userId: { documentId, userId } },
  });
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const collaborator = await getCollaborator(id, session.user.id);
  if (!collaborator) {
    return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  }

  const document = await prisma.document.findUnique({
    where: { id },
    include: {
      collaborators: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      operations: {
        orderBy: [{ timestamp: 'asc' }, { clientId: 'asc' }],
      },
      versions: {
        orderBy: { createdAt: 'desc' },
        take: 50,
      },
    },
  });

  if (!document) {
    return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    data: { ...document, role: collaborator.role },
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const collaborator = await getCollaborator(id, session.user.id);
  if (!collaborator || collaborator.role === 'VIEWER') {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  const document = await prisma.document.update({
    where: { id },
    data: { ...parsed.data, updatedAt: new Date() },
  });

  return NextResponse.json({ success: true, data: document });
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const collaborator = await getCollaborator(id, session.user.id);
  if (!collaborator || collaborator.role !== 'OWNER') {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  await prisma.document.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
