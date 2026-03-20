'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { MessageSquare, Send, Loader2, Users, Search } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useChatRooms, useChatMessages, useSendMessage } from '@/hooks'
import type { ChatRoom, ChatMessage } from '@/types/chats.types'

function RoomItem({ room, active, onClick }: { room: ChatRoom; active: boolean; onClick: () => void }) {
  const name = room.candidate_name ?? 'Candidate'
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
        active ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
      }`}
    >
      <div className="relative shrink-0">
        <Avatar className="h-9 w-9">
          <AvatarFallback className={`text-xs font-semibold ${active ? 'bg-primary/20 text-primary' : 'bg-muted'}`}>
            {initials}
          </AvatarFallback>
        </Avatar>
        {(room.unread_count ?? 0) > 0 && (
          <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
            {room.unread_count}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between">
          <p className="font-medium text-sm truncate">{name}</p>
          {room.updated_at && (
            <span className="text-[10px] text-muted-foreground shrink-0 ml-1">
              {new Date(room.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground truncate">{room.last_message ?? 'Start the conversation'}</p>
      </div>
    </button>
  )
}

function MessageBubble({ msg, isOwn }: { msg: ChatMessage; isOwn: boolean }) {
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
        isOwn
          ? 'bg-primary text-primary-foreground rounded-br-md'
          : 'bg-muted text-foreground rounded-bl-md'
      }`}>
        {msg.content}
        <p className={`text-[10px] mt-1 ${isOwn ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>
          {new Date(msg.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  )
}

export default function RecruiterMessagesPage() {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [roomSearch, setRoomSearch] = useState('')

  const { data: rooms, isLoading: roomsLoading } = useChatRooms()
  const { data: messages, isLoading: messagesLoading } = useChatMessages(selectedRoomId ?? '')
  const sendMutation = useSendMessage()

  const roomList: ChatRoom[] = (rooms as any)?.results ?? rooms ?? []
  const messageList: ChatMessage[] = (messages as any)?.results ?? messages ?? []

  const filteredRooms = roomSearch
    ? roomList.filter(r => (r.candidate_name ?? '').toLowerCase().includes(roomSearch.toLowerCase()))
    : roomList

  const selectedRoom = roomList.find(r => r.id === selectedRoomId)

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
        <p className="text-muted-foreground text-sm mt-1">Communicate with candidates and your team</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
        style={{ height: 'min(640px, calc(100vh - 220px))' }}
      >
        {/* Sidebar: Room List */}
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="pb-3 shrink-0">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4" />Conversations
            </CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search candidates..."
                value={roomSearch}
                onChange={e => setRoomSearch(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-0 overflow-hidden">
            <ScrollArea className="h-full">
              {roomsLoading ? (
                <div className="space-y-2 p-3">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
                </div>
              ) : filteredRooms.length === 0 ? (
                <div className="p-6 text-center">
                  <MessageSquare className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No conversations yet</p>
                </div>
              ) : (
                <div className="space-y-0.5 p-2">
                  {filteredRooms.map(room => (
                    <RoomItem
                      key={room.id}
                      room={room}
                      active={selectedRoomId === room.id}
                      onClick={() => setSelectedRoomId(room.id)}
                    />
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Main: Message Thread */}
        <Card className="md:col-span-2 flex flex-col overflow-hidden">
          {!selectedRoomId ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-8">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <MessageSquare className="w-8 h-8 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Select a conversation</p>
                <p className="text-sm text-muted-foreground mt-1">Choose a chat to view messages with a candidate</p>
              </div>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <CardHeader className="pb-3 border-b shrink-0">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                      {(selectedRoom?.candidate_name ?? 'C').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-sm font-semibold">{selectedRoom?.candidate_name ?? 'Candidate'}</CardTitle>
                    <CardDescription className="text-xs">Candidate conversation</CardDescription>
                  </div>
                </div>
              </CardHeader>

              {/* Messages */}
              <ScrollArea className="flex-1 p-4">
                {messagesLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => <Skeleton key={i} className={`h-10 rounded-2xl ${i % 2 === 0 ? 'w-2/3 ml-auto' : 'w-1/2'}`} />)}
                  </div>
                ) : messageList.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-sm text-muted-foreground">No messages yet. Say hello!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messageList.map(msg => (
                      <MessageBubble
                        key={msg.id}
                        msg={msg}
                        isOwn={msg.sender === selectedRoom?.recruiter}
                      />
                    ))}
                  </div>
                )}
              </ScrollArea>

              {/* Input */}
              <div className="p-3 border-t shrink-0 flex gap-2">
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
                  {sendMutation.isPending
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <Send className="w-4 h-4" />}
                </Button>
              </div>
            </>
          )}
        </Card>
      </motion.div>
    </main>
  )
}
