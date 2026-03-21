// client/app/api/chat/route.ts
// Server-side proxy for the AI assistant — avoids browser CORS on direct
// Django requests. Forwards the request to Django and returns the reply.
import { NextRequest, NextResponse } from 'next/server'

const DJANGO_ASSISTANT = `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1'}/chat/assistant/`

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    // Forward the auth token if the client sent one
    const auth = req.headers.get('authorization')
    if (auth) headers['Authorization'] = auth

    const upstream = await fetch(DJANGO_ASSISTANT, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })

    const data = await upstream.json()
    return NextResponse.json(data, { status: upstream.status })
  } catch (err) {
    console.error('[/api/chat] proxy error:', err)
    return NextResponse.json(
      { message: 'Assistant unavailable. Please try again later.' },
      { status: 502 },
    )
  }
}
