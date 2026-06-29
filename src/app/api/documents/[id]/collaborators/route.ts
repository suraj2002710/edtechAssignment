import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { addCollaboratorSchema } from '@/lib/utils/validation';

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

  const collaborators = await prisma.collaborator.findMany({
    where: { documentId: id },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json({ success: true, data: collaborators });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const myCollab = await prisma.collaborator.findUnique({
    where: { documentId_userId: { documentId: id, userId: session.user.id } },
  });
  if (!myCollab || myCollab.role !== 'OWNER') {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const parsed = addCollaboratorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) {
    return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
  }

  const existing = await prisma.collaborator.findUnique({
    where: { documentId_userId: { documentId: id, userId: user.id } },
  });
  if (existing) {
    const updated = await prisma.collaborator.update({
      where: { id: existing.id },
      data: { role: parsed.data.role },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    return NextResponse.json({ success: true, data: updated });
  }

  const collaborator = await prisma.collaborator.create({
    data: {
      documentId: id,
      userId: user.id,
      role: parsed.data.role,
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json({ success: true, data: collaborator });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const myCollab = await prisma.collaborator.findUnique({
    where: { documentId_userId: { documentId: id, userId: session.user.id } },
  });
  if (!myCollab || myCollab.role !== 'OWNER') {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  if (!userId) {
    return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 });
  }

  if (userId === session.user.id) {
    return NextResponse.json({ success: false, error: 'Cannot remove yourself' }, { status: 400 });
  }

  await prisma.collaborator.deleteMany({
    where: { documentId: id, userId },
  });

  return NextResponse.json({ success: true });
}
