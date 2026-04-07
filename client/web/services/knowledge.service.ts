// client/services/knowledge.service.ts
//
// Route map:
//   GET    /assistant/knowledge/                 list all documents
//   POST   /assistant/knowledge/                 create document record
//   POST   /assistant/knowledge/upload-file/     upload file → Supabase, return URL
//   GET    /assistant/knowledge/active/          get active document
//   GET    /assistant/knowledge/{id}/            retrieve single document
//   PATCH  /assistant/knowledge/{id}/            update document
//   DELETE /assistant/knowledge/{id}/            delete document
//   POST   /assistant/knowledge/{id}/activate/   activate + start embedding
//   GET    /assistant/escalations/               list escalation tickets
//   GET    /assistant/escalations/open/          list open tickets
//   PATCH  /assistant/escalations/{id}/          update ticket (status / notes)

import apiClient from '@/lib/api-client'

// ─── Django response envelope ─────────────────────────────────────────────────

interface ApiEnvelope<T> {
  success: boolean
  data: T
  message?: string
}

// ─── Domain types ─────────────────────────────────────────────────────────────

export type KnowledgeSourceType = 'url' | 'gdrive'
export type KnowledgeEmbedStatus = 'pending' | 'embedding' | 'ready' | 'failed'

export interface KnowledgeDocument {
  id: string
  title: string
  version: string
  source_type: KnowledgeSourceType
  document_url: string
  is_active: boolean
  embed_status: KnowledgeEmbedStatus
  embed_error: string
  chunk_count: number
  notes: string
  uploaded_by_email: string | null
  created_at: string
  updated_at: string
}

export interface CreateKnowledgeDocumentPayload {
  title: string
  version: string
  source_type: KnowledgeSourceType
  document_url: string
  notes?: string
}

export interface UpdateKnowledgeDocumentPayload {
  title?: string
  version?: string
  source_type?: KnowledgeSourceType
  document_url?: string
  notes?: string
}

export type EscalationStatus = 'open' | 'in_review' | 'resolved' | 'closed'
export type EscalationReason =
  | 'cannot_answer'
  | 'user_requested'
  | 'sensitive_topic'
  | 'repeated_fail'

export interface EscalationTicket {
  id: string
  session_id: string
  user_email: string
  reason: EscalationReason
  status: EscalationStatus
  original_question: string
  resolution_notes: string
  created_at: string
}

export interface UpdateEscalationPayload {
  status?: EscalationStatus
  resolution_notes?: string
  assigned_to?: string
}

// ─── Service ─────────────────────────────────────────────────────────────────

export const knowledgeService = {
  // ── Documents ───────────────────────────────────────────────────────────────

  async listDocuments(): Promise<KnowledgeDocument[]> {
    const res = await apiClient.get<ApiEnvelope<KnowledgeDocument[]>>(
      '/assistant/knowledge/',
    )
    return res.data ?? []
  },

  async getActiveDocument(): Promise<KnowledgeDocument | null> {
    const res = await apiClient.get<ApiEnvelope<KnowledgeDocument | null>>(
      '/assistant/knowledge/active/',
    )
    return res.data ?? null
  },

  async getDocument(id: string): Promise<KnowledgeDocument> {
    const res = await apiClient.get<ApiEnvelope<KnowledgeDocument>>(
      `/assistant/knowledge/${id}/`,
    )
    return res.data
  },

  async createDocument(
    payload: CreateKnowledgeDocumentPayload,
  ): Promise<KnowledgeDocument> {
    const res = await apiClient.post<ApiEnvelope<KnowledgeDocument>>(
      '/assistant/knowledge/',
      payload,
    )
    return res.data
  },

  async updateDocument(
    id: string,
    payload: UpdateKnowledgeDocumentPayload,
  ): Promise<KnowledgeDocument> {
    const res = await apiClient.patch<ApiEnvelope<KnowledgeDocument>>(
      `/assistant/knowledge/${id}/`,
      payload,
    )
    return res.data
  },

  async deleteDocument(id: string): Promise<void> {
    await apiClient.delete(`/assistant/knowledge/${id}/`)
  },

  async activateDocument(id: string): Promise<KnowledgeDocument> {
    const res = await apiClient.post<ApiEnvelope<KnowledgeDocument>>(
      `/assistant/knowledge/${id}/activate/`,
    )
    return res.data
  },

  /** Upload a file to Supabase knowledge-docs bucket. Returns the public URL. */
  async uploadFile(file: File): Promise<string> {
    const form = new FormData()
    form.append('file', file)
    const res = await apiClient.post<ApiEnvelope<{ url: string; filename: string }>>(
      '/assistant/knowledge/upload-file/',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    const url = res.data?.url
    if (!url) throw new Error('Upload succeeded but no URL returned.')
    return url
  },

  // ── Escalations ─────────────────────────────────────────────────────────────

  async listEscalations(): Promise<EscalationTicket[]> {
    const res = await apiClient.get<ApiEnvelope<EscalationTicket[]>>(
      '/assistant/escalations/',
    )
    return res.data ?? []
  },

  async listOpenEscalations(): Promise<EscalationTicket[]> {
    const res = await apiClient.get<ApiEnvelope<EscalationTicket[]>>(
      '/assistant/escalations/open/',
    )
    return res.data ?? []
  },

  async updateEscalation(
    id: string,
    payload: UpdateEscalationPayload,
  ): Promise<EscalationTicket> {
    const res = await apiClient.patch<ApiEnvelope<EscalationTicket>>(
      `/assistant/escalations/${id}/`,
      payload,
    )
    return res.data
  },
}
