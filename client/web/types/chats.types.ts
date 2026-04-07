// client/types/chats.types.ts

// ── Chat ──────────────────────────────────────────────────────────────────────

export interface ChatRoom {
  id: string
  candidate: string
  candidate_name?: string
  recruiter: string
  recruiter_name?: string
  application?: string | null
  last_message?: ChatMessage | null
  unread_count?: number
  created_at: string
  updated_at?: string
}

export interface ChatMessage {
  id: string
  room: string
  sender: string
  sender_name?: string
  content: string
  read: boolean
  created_at: string
}