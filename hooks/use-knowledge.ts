'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  knowledgeService,
  CreateKnowledgeDocumentPayload,
  UpdateKnowledgeDocumentPayload,
  UpdateEscalationPayload,
} from '@/services/knowledge.service'

// ─── Query keys ──────────────────────────────────────────────────────────────

export const knowledgeKeys = {
  all:        ['knowledge'] as const,
  documents:  () => [...knowledgeKeys.all, 'documents'] as const,
  active:     () => [...knowledgeKeys.all, 'active'] as const,
  document:   (id: string) => [...knowledgeKeys.documents(), id] as const,
  escalations:     () => [...knowledgeKeys.all, 'escalations'] as const,
  openEscalations: () => [...knowledgeKeys.escalations(), 'open'] as const,
}

// ─── Document queries ─────────────────────────────────────────────────────────

export function useKnowledgeDocuments() {
  return useQuery({
    queryKey: knowledgeKeys.documents(),
    queryFn:  knowledgeService.listDocuments,
  })
}

export function useActiveKnowledgeDocument() {
  return useQuery({
    queryKey: knowledgeKeys.active(),
    queryFn:  knowledgeService.getActiveDocument,
  })
}

// ─── Document mutations ────────────────────────────────────────────────────────

export function useCreateKnowledgeDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateKnowledgeDocumentPayload) =>
      knowledgeService.createDocument(payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: knowledgeKeys.documents() }) },
  })
}

export function useUpdateKnowledgeDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateKnowledgeDocumentPayload }) =>
      knowledgeService.updateDocument(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: knowledgeKeys.documents() }) },
  })
}

export function useDeleteKnowledgeDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => knowledgeService.deleteDocument(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: knowledgeKeys.documents() }) },
  })
}

export function useActivateKnowledgeDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => knowledgeService.activateDocument(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: knowledgeKeys.documents() })
      qc.invalidateQueries({ queryKey: knowledgeKeys.active() })
    },
  })
}

export function useUploadKnowledgeFile() {
  return useMutation({
    mutationFn: (file: File) => knowledgeService.uploadFile(file),
  })
}

// ─── Escalation queries / mutations ──────────────────────────────────────────

export function useEscalations() {
  return useQuery({
    queryKey: knowledgeKeys.escalations(),
    queryFn:  knowledgeService.listEscalations,
  })
}

export function useOpenEscalations() {
  return useQuery({
    queryKey: knowledgeKeys.openEscalations(),
    queryFn:  knowledgeService.listOpenEscalations,
  })
}

export function useUpdateEscalation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateEscalationPayload }) =>
      knowledgeService.updateEscalation(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: knowledgeKeys.escalations() })
      qc.invalidateQueries({ queryKey: knowledgeKeys.openEscalations() })
    },
  })
}
