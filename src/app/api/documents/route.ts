import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { createDocumentSchema } from '@/lib/utils/validation';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const collaborations = await prisma.collaborator.findMany({
    where: { userId: session.user.id },
    include: {
      document: {
        include: {
          collaborators: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
    },
    orderBy: { document: { updatedAt: 'desc' } },
  });

  const documents = collaborations.map(c => ({
    ...c.document,
    role: c.role,
    collaborators: c.document.collaborators,
  }));

  return NextResponse.json({ success: true, data: documents });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  const document = await prisma.document.create({
    data: {
      id: parsed.data.id,
      title: parsed.data.title,
      collaborators: {
        create: {
          userId: session.user.id,
          role: 'OWNER',
        },
      },
    },
    include: {
      collaborators: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
    },
  });

  return NextResponse.json({ success: true, data: document });
}
