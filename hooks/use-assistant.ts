"use client"

import { useMutation } from "@tanstack/react-query"
import { assistantService, AssistantMessagePayload } from "@/services/assistant.service"

/**
 * Mutation hook for sending messages to the AI assistant.
 *
 * Usage:
 *   const mutation = useSendAssistantMessage()
 *   mutation.mutateAsync({ message: "...", session_id: "..." })
 *
 * State:
 *   mutation.isPending — true while the request is in flight
 *   mutation.isError   — true if the last call threw
 */
export function useSendAssistantMessage() {
    return useMutation({
        mutationFn: (payload: AssistantMessagePayload) =>
            assistantService.sendMessage(payload),
    })
}
