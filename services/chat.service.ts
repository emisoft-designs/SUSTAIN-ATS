// client/services/chat.service.ts
import apiClient from "@/lib/api-client"
import { ChatRoom, ChatMessage } from "@/types/chats.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET|POST   /api/v1/chat/rooms/               list / get-or-create
// GET|PATCH|DELETE /api/v1/chat/rooms/{id}/
// GET        /api/v1/chat/rooms/{id}/messages/ list messages (marks unread as read)
// POST       /api/v1/chat/rooms/{id}/send/     send a message via REST

export interface ChatRoomPayload {
    candidate: string
    recruiter: string
    application?: string
}

export interface SendChatMessagePayload {
    content: string
}

export interface SendMessageResponse {
    message: string
    data: ChatMessage
}

export const chatService = {

    // ── Chat rooms ────────────────────────────────────────────────────────────

    /** List all chat rooms the authenticated user participates in. */
    async listRooms(): Promise<ChatRoom[]> {
        return apiClient.get("/chat/rooms/")
    },

    /**
     * Get or create a chat room between a candidate and recruiter.
     * Returns the existing room (200) or a newly created one (201).
     */
    async getOrCreateRoom(data: ChatRoomPayload): Promise<ChatRoom> {
        return apiClient.post("/chat/rooms/", data)
    },

    async getRoom(id: string): Promise<ChatRoom> {
        return apiClient.get(`/chat/rooms/${id}/`)
    },

    async updateRoom(id: string, data: Partial<ChatRoomPayload>): Promise<ChatRoom> {
        return apiClient.patch(`/chat/rooms/${id}/`, data)
    },

    /** Delete a chat room and all its messages. */
    async deleteRoom(id: string): Promise<void> {
        return apiClient.delete(`/chat/rooms/${id}/`)
    },

    // ── Messages ──────────────────────────────────────────────────────────────

    /**
     * List all messages in a room. Automatically marks unread messages as read
     * for the requesting user.
     */
    async listMessages(roomId: string): Promise<ChatMessage[]> {
        return apiClient.get(`/chat/rooms/${roomId}/messages/`)
    },

    /** Send a message via REST (also triggers new_message notification). */
    async sendMessage(
        roomId: string,
        content: string
    ): Promise<SendMessageResponse> {
        return apiClient.post(`/chat/rooms/${roomId}/send/`, { content })
    },
}
