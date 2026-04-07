"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { chatService } from "@/services/chat.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type { ChatRoomPayload } from "@/services/chat.service"

// ─────────────────────────────────────────────────────────────────────────────
// Queries
// ─────────────────────────────────────────────────────────────────────────────

export function useChatRooms() {
    return useQuery({
        queryKey:  QUERY_KEYS.chat.rooms(),
        queryFn:   () => chatService.listRooms(),
        staleTime: STALE_TIMES.SHORT,
    })
}

export function useChatRoom(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.chat.room(id),
        queryFn:   () => chatService.getRoom(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.SHORT,
    })
}

/**
 * List all messages in a room.
 * The server automatically marks unread messages as read on every fetch, so
 * after this query completes the unread badge should be refreshed too.
 */
export function useChatMessages(roomId: string) {
    const queryClient = useQueryClient()

    return useQuery({
        queryKey:  QUERY_KEYS.chat.messages(roomId),
        queryFn:   () => chatService.listMessages(roomId),
        enabled:   !!roomId,
        staleTime: STALE_TIMES.SHORT,
        // After messages are fetched (server marks them read), re-sync the
        // room list so unread_count reflects the latest state.
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.rooms() })
        },
    } as Parameters<typeof useQuery>[0])
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get-or-create a chat room. Returns the existing room (HTTP 200) or a newly
 * created one (HTTP 201) — same handler either way from the caller's perspective.
 */
export function useGetOrCreateChatRoom() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: ChatRoomPayload) => chatService.getOrCreateRoom(data),
        onSuccess: (room) => {
            queryClient.setQueryData(QUERY_KEYS.chat.room(room.id), room)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.rooms() })
        },
    })
}

export function useUpdateChatRoom() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<ChatRoomPayload> }) =>
            chatService.updateRoom(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.chat.room(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.rooms() })
        },
    })
}

export function useDeleteChatRoom() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => chatService.deleteRoom(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.chat.room(id) })
            queryClient.removeQueries({ queryKey: QUERY_KEYS.chat.messages(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.rooms() })
        },
    })
}

/**
 * Send a REST message (also works alongside WebSocket for reliability).
 * Appends the new message directly into the cache to avoid a full re-fetch.
 */
export function useSendMessage() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ roomId, content }: { roomId: string; content: string }) =>
            chatService.sendMessage(roomId, content),
        onSuccess: (response, { roomId }) => {
            queryClient.setQueryData(
                QUERY_KEYS.chat.messages(roomId),
                (old: ReturnType<typeof chatService.listMessages> extends Promise<infer T> ? T : never) => {
                    if (!old) return [response.data]
                    return [...old, response.data]
                }
            )
            // Refresh room list to update last_message / last_message_at.
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.rooms() })
        },
    })
}
