'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bell, MessageSquare, Send, Inbox, ChevronLeft, ChevronRight, Circle,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs'

import {
  useAdminReceivedMessages,
  useAdminSentMessages,
  useSendAdminMessage,
  useMarkAdminMessageRead,
} from '@/hooks'

// ─── Types ───────────────────────────────────────────────────────────────────

interface AdminChatMessage {
  id: string
  sender: { full_name: string }
  recipient: { full_name: string }
  subject: string
  content: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  read: boolean
  created_at: string
}

type PaginatedResponse<T> = {
  results: T[]
  count: number
  next: string | null
  previous: string | null
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeTime(iso: string) {
  return formatDistanceToNow(new Date(iso), { addSuffix: true })
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

// ─── Priority Badge ───────────────────────────────────────────────────────────

function PriorityBadge({ priority }: { priority: AdminChatMessage['priority'] }) {
  const map: Record<AdminChatMessage['priority'], { label: string; className: string }> = {
    low:    { label: 'Low',    className: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400' },
    normal: { label: 'Normal', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400' },
    high:   { label: 'High',   className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400' },
    urgent: { label: 'Urgent', className: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400' },
  }
  const { label, className } = map[priority]
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
      {label}
    </span>
  )
}

// ─── Message Detail Dialog ────────────────────────────────────────────────────

function MessageDetailDialog({
  message,
  onClose,
  onMarkRead,
}: {
  message: AdminChatMessage | null
  onClose: () => void
  onMarkRead: (id: string) => void
}) {
  return (
    <Dialog open={!!message} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-6">{message?.subject}</DialogTitle>
          <DialogDescription asChild>
            <div className="flex items-center gap-2 flex-wrap mt-1">
              {message && <PriorityBadge priority={message.priority} />}
              {message && !message.read && (
                <Badge variant="secondary" className="text-xs">Unread</Badge>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>

        {message && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-[90px_1fr] gap-x-2 gap-y-1.5 text-sm">
              <span className="text-muted-foreground font-medium">From</span>
              <span>{message.sender.full_name}</span>
              <span className="text-muted-foreground font-medium">To</span>
              <span>{message.recipient.full_name}</span>
              <span className="text-muted-foreground font-medium">Sent</span>
              <span>{formatDate(message.created_at)}</span>
            </div>
            <Card className="bg-muted/30">
              <CardContent className="pt-4 text-sm whitespace-pre-wrap leading-relaxed">
                {message.content}
              </CardContent>
            </Card>
            {!message.read && (
              <Button
                size="sm"
                className="self-start"
                onClick={() => onMarkRead(message.id)}
              >
                Mark as Read
              </Button>
            )}
          </div>
        )}

        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  )
}

// ─── Tab 1: Inbox ─────────────────────────────────────────────────────────────

function InboxTab() {
  const { data, isLoading } = useAdminReceivedMessages()
  const markRead = useMarkAdminMessageRead()
  const [selected, setSelected] = useState<AdminChatMessage | null>(null)

  const paginated = data as PaginatedResponse<AdminChatMessage> | undefined
  const messages = paginated?.results ?? []
  const unreadCount = messages.filter((m) => !m.read).length

  function handleMarkRead(id: string) {
    markRead.mutate(id, {
      onSuccess: () => {
        toast.success('Message marked as read.')
        // Update local selected if it's the same message
        if (selected?.id === id) {
          setSelected((prev) => prev ? { ...prev, read: true } : prev)
        }
      },
      onError: () => toast.error('Failed to mark as read.'),
    })
  }

  return (
    <>
      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Received</CardDescription>
            <CardTitle className="text-3xl">
              {isLoading ? <Skeleton className="h-8 w-16" /> : messages.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unread</CardDescription>
            <CardTitle className="text-3xl text-blue-600 dark:text-blue-400">
              {isLoading ? <Skeleton className="h-8 w-16" /> : unreadCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Message list */}
      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[...Array(5)].map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-4 flex gap-3">
                <Skeleton className="size-2 rounded-full mt-1.5 shrink-0" />
                <div className="flex-1 flex flex-col gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20 text-center text-muted-foreground">
          <Inbox className="size-10 mb-3 opacity-40" />
          <p className="font-medium">Inbox is empty</p>
          <p className="text-sm">No messages received yet.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.15 }}
              >
                <Card
                  className={`cursor-pointer transition-colors hover:bg-muted/30 ${!msg.read ? 'border-l-4 border-l-blue-500' : ''}`}
                  onClick={() => setSelected(msg)}
                >
                  <CardContent className="pt-3 pb-3 flex items-start gap-3">
                    {/* Unread indicator */}
                    <div className="mt-1.5 shrink-0">
                      {!msg.read ? (
                        <Circle className="size-2 fill-blue-500 text-blue-500" />
                      ) : (
                        <div className="size-2" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className={`text-sm truncate ${!msg.read ? 'font-semibold' : 'font-normal'}`}>
                          {msg.sender.full_name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <PriorityBadge priority={msg.priority} />
                          <span className="text-xs text-muted-foreground">{relativeTime(msg.created_at)}</span>
                        </div>
                      </div>
                      <p className={`text-sm mt-0.5 truncate ${!msg.read ? 'font-semibold' : ''}`}>
                        {msg.subject}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {msg.content.slice(0, 100)}{msg.content.length > 100 ? '…' : ''}
                      </p>
                    </div>

                    {!msg.read && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0 text-xs"
                        onClick={(e) => { e.stopPropagation(); handleMarkRead(msg.id) }}
                        disabled={markRead.isPending}
                      >
                        Mark Read
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <MessageDetailDialog
        message={selected}
        onClose={() => setSelected(null)}
        onMarkRead={(id) => {
          handleMarkRead(id)
          setSelected((prev) => prev?.id === id ? { ...prev, read: true } : prev)
        }}
      />
    </>
  )
}

// ─── Tab 2: Send Message ──────────────────────────────────────────────────────

function SendMessageTab() {
  const sendMessage = useSendAdminMessage()
  const { data: sentData, isLoading: sentLoading } = useAdminSentMessages()
  const [sentPage, setSentPage] = useState(1)

  const [recipientId, setRecipientId] = useState('')
  const [subject, setSubject] = useState('')
  const [content, setContent] = useState('')
  const [priority, setPriority] = useState<AdminChatMessage['priority']>('normal')

  const sentPaginated = sentData as PaginatedResponse<AdminChatMessage> | undefined
  const sentMessages = sentPaginated?.results ?? []
  const sentTotal = sentPaginated?.count ?? 0
  const pageSize = 10
  const sentTotalPages = Math.ceil(sentTotal / pageSize)

  function handleSend() {
    if (!recipientId.trim() || !subject.trim() || !content.trim()) {
      toast.error('Recipient ID, subject and content are required.')
      return
    }
    sendMessage.mutate(
      { recipient_id: recipientId, subject, content, priority },
      {
        onSuccess: () => {
          toast.success('Message sent.')
          setRecipientId(''); setSubject(''); setContent(''); setPriority('normal')
        },
        onError: () => toast.error('Failed to send message.'),
      }
    )
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Send form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Send className="size-4" /> New Message
          </CardTitle>
          <CardDescription>Send an in-app message to a user by their ID.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="msg-recipient">Recipient ID (UUID)</Label>
            <Input
              id="msg-recipient"
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="font-mono text-sm"
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="msg-subject">Subject</Label>
            <Input id="msg-subject" placeholder="Message subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="msg-content">Content</Label>
            <Textarea
              id="msg-content"
              placeholder="Write your message…"
              className="min-h-[120px]"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="msg-priority">Priority</Label>
            <Select value={priority} onValueChange={(v) => setPriority(v as AdminChatMessage['priority'])}>
              <SelectTrigger id="msg-priority" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleSend} disabled={sendMessage.isPending} className="self-start">
            {sendMessage.isPending ? 'Sending…' : 'Send Message'}
          </Button>
        </CardContent>
      </Card>

      {/* Sent messages */}
      <div className="flex flex-col gap-3">
        <h3 className="font-medium text-base">Sent Messages</h3>
        {sentLoading ? (
          <div className="flex flex-col gap-2">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardContent className="pt-3 pb-3 flex items-center justify-between">
                  <div className="flex flex-col gap-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="h-5 w-14" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : sentMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center text-muted-foreground">
            <MessageSquare className="size-8 mb-2 opacity-40" />
            <p className="text-sm">No sent messages yet.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {sentMessages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Card>
                      <CardContent className="pt-3 pb-3 flex items-center justify-between gap-4">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium truncate">To: {msg.recipient.full_name}</span>
                          </div>
                          <span className="text-sm text-muted-foreground truncate">{msg.subject}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <PriorityBadge priority={msg.priority} />
                          <span className="text-xs text-muted-foreground whitespace-nowrap">{relativeTime(msg.created_at)}</span>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {sentTotalPages > 1 && (
              <div className="flex items-center justify-between text-sm text-muted-foreground pt-1">
                <span>Page {sentPage} of {sentTotalPages}</span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" className="size-8" onClick={() => setSentPage((p) => Math.max(1, p - 1))} disabled={sentPage === 1}>
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="size-8" onClick={() => setSentPage((p) => Math.min(sentTotalPages, p + 1))} disabled={sentPage === sentTotalPages}>
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─── Page Root ────────────────────────────────────────────────────────────────

export default function AdminNotificationsPage() {
  return (
    <div className="flex flex-col gap-6 py-4 px-4 md:px-6 md:py-6">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10">
          <Bell className="size-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Notifications & Messaging</h1>
          <p className="text-sm text-muted-foreground">Manage your admin inbox and send in-app messages.</p>
        </div>
      </div>

      <Tabs defaultValue="inbox" className="w-full">
        <TabsList className="mb-2">
          <TabsTrigger value="inbox">Inbox</TabsTrigger>
          <TabsTrigger value="send">Send Message</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox" className="flex flex-col gap-6">
          <InboxTab />
        </TabsContent>

        <TabsContent value="send" className="flex flex-col gap-6">
          <SendMessageTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
