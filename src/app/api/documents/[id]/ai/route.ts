import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { aiActionSchema } from '@/lib/utils/validation';

type RouteContext = { params: Promise<{ id: string }> };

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
  const parsed = aiActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { action, selectedText, documentContent } = parsed.data;
  const fullText = documentContent.blocks.map(b => b.content).join('\n\n');

  try {
    const { openai } = await import('@ai-sdk/openai');
    const { generateText } = await import('ai');

    let prompt = '';
    switch (action) {
      case 'summarize':
        prompt = `Summarize the following document concisely:\n\n${fullText}`;
        break;
      case 'generate_title':
        prompt = `Generate a concise, descriptive title for this document. Return ONLY the title, nothing else:\n\n${fullText}`;
        break;
      case 'improve_writing':
        prompt = `Improve the writing quality of the following text. Return only the improved text, no explanations:\n\n${selectedText || fullText}`;
        break;
      case 'rewrite':
        prompt = `Rewrite the following text in a clearer, more professional way. Return only the rewritten text:\n\n${selectedText || fullText}`;
        break;
      case 'extract_actions':
        prompt = `Extract action items from the following document. Return them as a bulleted list:\n\n${fullText}`;
        break;
      case 'meeting_notes':
        prompt = `Convert the following text into structured meeting notes with sections for Attendees, Key Discussion Points, Decisions Made, and Action Items:\n\n${fullText}`;
        break;
    }

    const result = await generateText({
      model: openai('gpt-4o-mini'),
      prompt,
    });

    return NextResponse.json({
      success: true,
      data: { result: result.text, action },
    });
  } catch (error) {
    console.error('AI error:', error);
    return NextResponse.json({ success: false, error: 'AI service unavailable' }, { status: 503 });
  }
}
