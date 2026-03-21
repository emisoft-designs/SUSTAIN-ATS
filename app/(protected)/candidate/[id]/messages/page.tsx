// client/app/(protected)/candidate/[id]/messages/page.tsx

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { MessageSquare, Send, Loader2, Users } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { useChatRooms, useChatMessages, useSendMessage } from '@/hooks'

export default function CandidateMessagesPage() {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  const { data: rooms, isLoading: roomsLoading } = useChatRooms()
  const { data: messages, isLoading: messagesLoading } = useChatMessages(selectedRoomId ?? '')
  const sendMutation = useSendMessage()

  const roomList = (rooms as any)?.results ?? rooms ?? []
  const messageList = (messages as any)?.results ?? messages ?? []

  const handleSend = () => {
    if (!selectedRoomId || !draft.trim()) return
    sendMutation.mutate(
      { roomId: selectedRoomId, content: draft.trim() },
      { onSuccess: () => setDraft('') },
    )
  }

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-6xl mx-auto w-full">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Messages</h1>
        <p className="text-muted-foreground text-sm mt-1">Communicate with recruiters and hiring teams</p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[600px]">
        {/* Room list */}
        <Card className="flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="w-4 h-4" />Conversations
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 p-0">
            <ScrollArea className="h-full">
              {roomsLoading ? (
                <div className="space-y-2 p-3">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
                </div>
              ) : (roomList as any[]).length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">No conversations yet</div>
              ) : (
                <div className="space-y-1 p-2">
                  {(roomList as any[]).map((room: any) => (
                    <button
                      key={room.id}
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                        selectedRoomId === room.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                      }`}
                    >
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="text-xs">{(room.name ?? 'R')[0]}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{room.name ?? 'Recruiter'}</p>
                        <p className="text-xs text-muted-foreground truncate">{room.last_message ?? 'No messages'}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Message thread */}
        <Card className="md:col-span-2 flex flex-col">
          {!selectedRoomId ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-6">
              <MessageSquare className="w-12 h-12 text-muted-foreground/30" />
              <p className="font-medium text-muted-foreground">Select a conversation</p>
              <p className="text-sm text-muted-foreground">Choose a chat room to view messages</p>
            </div>
          ) : (
            <>
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-base">
                  {(roomList as any[]).find((r: any) => r.id === selectedRoomId)?.name ?? 'Conversation'}
                </CardTitle>
                <CardDescription>Chat with your recruiter</CardDescription>
              </CardHeader>
              <ScrollArea className="flex-1 p-4">
                {messagesLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-2/3 rounded-lg" />)}
                  </div>
                ) : (messageList as any[]).length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No messages yet. Say hello!</p>
                ) : (
                  <div className="space-y-3">
                    {(messageList as any[]).map((msg: any) => (
                      <div key={msg.id} className={`flex ${msg.is_mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm ${
                          msg.is_mine ? 'bg-primary text-primary-foreground' : 'bg-muted'
                        }`}>
                          {msg.content}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
              <div className="p-3 border-t flex gap-2">
                <Input
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1"
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                />
                <Button
                  size="icon"
                  className="gradient-brand text-white shrink-0"
                  onClick={handleSend}
                  disabled={!draft.trim() || sendMutation.isPending}
                >
                  {sendMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </main>
  )
}
