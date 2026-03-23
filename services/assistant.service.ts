// client/services/assistant.service.ts
//
// AI assistant service — calls the Next.js same-origin proxy route
// (/api/chat) which forwards to Django server-side (no CORS issues).
// httpOnly cookies are forwarded automatically by the proxy.
//
// Route map:
//   POST /api/chat  →  Django POST /api/v1/chat/assistant/

// Next.js API route — same origin, so no CORS.
const ASSISTANT_URL = '/api/chat'

export interface AssistantMessagePayload {
    message: string
    session_id: string
}

export const assistantService = {
    /**
     * Send a message to the AI assistant.
     * Returns the assistant's reply text.
     */
    async sendMessage(payload: AssistantMessagePayload): Promise<string> {
        const response = await fetch(ASSISTANT_URL, {
            method:      'POST',
            credentials: 'include',  // forward httpOnly cookies via the proxy
            headers:     { 'Content-Type': 'application/json' },
            body:        JSON.stringify(payload),
        })

        if (!response.ok) {
            throw new Error(`Assistant request failed: HTTP ${response.status}`)
        }

        const data = await response.json()
        // Django wraps the reply in { data: { message } } or { message }
        return data?.data?.message ?? data?.message ?? 'Sorry, I could not process that.'
    },
}
