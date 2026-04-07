// client/components/candidate/notifications.tsx

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Bell, BellOff, CheckCheck, Trash2, RefreshCw,
  Info, AlertCircle, Star, Briefcase, Calendar, MessageSquare,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  useNotifications, useMarkNotificationsRead, useClearReadNotifications,
  useUnreadNotificationCount,
} from '@/hooks'
import { toast } from 'sonner'
import type { NotificationPriority } from '@/services/notifications.service'

// ── Notification type icons ───────────────────────────────────────────────────
const TYPE_ICON: Record<string, any> = {
  application_update:   Briefcase,
  interview_scheduled:  Calendar,
  message:              MessageSquare,
  offer:                Star,
  system:               Info,
  alert:                AlertCircle,
}

const PRIORITY_STYLE: Record<NotificationPriority, string> = {
  low:    'border-l-gray-300 dark:border-l-gray-600',
  normal: 'border-l-blue-400',
  high:   'border-l-amber-400',
  urgent: 'border-l-red-500',
}

const PRIORITY_BADGE: Record<NotificationPriority, string> = {
  low:    'bg-gray-100 text-gray-600',
  normal: 'bg-blue-100 text-blue-700',
  high:   'bg-amber-100 text-amber-700',
  urgent: 'bg-red-100 text-red-700',
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

export default function CandidateNotificationsPage() {
  const [typeFilter, setTypeFilter]       = useState('all')
  const [readFilter, setReadFilter]       = useState<'all' | 'unread' | 'read'>('all')
  const [priorityFilter, setPriorityFilter] = useState('all')

  const { data, isLoading, isFetching, refetch } = useNotifications({
    ...(typeFilter !== 'all'    && { type: typeFilter }),
    ...(readFilter === 'unread' && { read: false }),
    ...(readFilter === 'read'   && { read: true }),
    ...(priorityFilter !== 'all' && { priority: priorityFilter as NotificationPriority }),
  })

  const { data: unreadData } = useUnreadNotificationCount()
  const markRead  = useMarkNotificationsRead()
  const clearRead = useClearReadNotifications()

  const notifications: any[] = (data as any)?.results ?? data ?? []
  const unreadCount = (unreadData as any)?.count ?? 0

  const handleMarkAllRead = () => {
    markRead.mutate({ mark_all: true }, {
      onSuccess: () => toast.success('All notifications marked as read'),
    })
  }

  const handleClearRead = () => {
    clearRead.mutate(undefined, {
      onSuccess: () => toast.success('Read notifications cleared'),
    })
  }

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ fontFamily: 'Syne, sans-serif' }}>
            Notifications
            {unreadCount > 0 && (
              <Badge className="bg-primary text-primary-foreground text-xs px-2">{unreadCount}</Badge>
            )}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? 'Loading...' : `${(data as any)?.count ?? notifications.length} notifications`}
            {isFetching && !isLoading && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button variant="outline" size="sm" className="gap-2 h-9" onClick={handleMarkAllRead}
            disabled={markRead.isPending || unreadCount === 0}>
            <CheckCheck className="w-4 h-4" />Mark all read
          </Button>
          <Button variant="outline" size="sm" className="gap-2 h-9 text-destructive hover:text-destructive"
            onClick={handleClearRead} disabled={clearRead.isPending}>
            <Trash2 className="w-4 h-4" />Clear read
          </Button>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total',    value: String((data as any)?.count ?? notifications.length), color: 'text-blue-600',  bg: 'bg-blue-50 dark:bg-blue-950' },
          { label: 'Unread',   value: String(unreadCount), color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-950' },
          { label: 'Urgent',   value: String(notifications.filter(n => n.priority === 'urgent').length), color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-950' },
          { label: 'High',     value: String(notifications.filter(n => n.priority === 'high').length), color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-950' },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-3 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${s.bg} shrink-0`}>
                <Bell className={`w-4 h-4 ${s.color}`} />
              </div>
              <div>
                <p className="text-xl font-bold leading-tight" style={{ fontFamily: 'Syne, sans-serif' }}>{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <Select value={readFilter} onValueChange={v => setReadFilter(v as any)}>
          <SelectTrigger className="h-9 w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="unread">Unread</SelectItem>
            <SelectItem value="read">Read</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-9 w-36"><SelectValue placeholder="Priority" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-9 w-44"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="application_update">Application updates</SelectItem>
            <SelectItem value="interview_scheduled">Interview scheduled</SelectItem>
            <SelectItem value="offer">Offers</SelectItem>
            <SelectItem value="message">Messages</SelectItem>
            <SelectItem value="system">System</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="ghost" size="sm" className="h-9 gap-2" onClick={() => refetch()}>
          <RefreshCw className="w-3.5 h-3.5" />Refresh
        </Button>
      </div>

      {/* Notification List */}
      {isLoading ? (
        <Card>
          <CardContent className="p-0 divide-y">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="flex gap-4 p-4">
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
            <BellOff className="w-12 h-12 text-muted-foreground/30" />
            <p className="font-medium text-muted-foreground">No notifications</p>
            <p className="text-sm text-muted-foreground">
              {typeFilter !== 'all' || readFilter !== 'all' ? 'Try adjusting your filters.' : "You're all caught up!"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y">
            {notifications.map((notif, i) => {
              const TypeIcon = TYPE_ICON[notif.notification_type] ?? Bell
              return (
                <motion.div
                  key={notif.id}
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i * 0.04, 0.3) }}
                  className={`flex gap-4 p-4 border-l-[3px] transition-colors hover:bg-muted/30 ${
                    PRIORITY_STYLE[notif.priority as NotificationPriority] ?? ''
                  } ${!notif.read ? 'bg-muted/10' : ''}`}
                >
                  <div className={`p-2 rounded-full shrink-0 ${
                    notif.priority === 'urgent' ? 'bg-red-100 text-red-600'
                    : notif.priority === 'high' ? 'bg-amber-100 text-amber-600'
                    : 'bg-muted text-muted-foreground'
                  }`}>
                    <TypeIcon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className={`text-sm font-medium ${!notif.read ? '' : 'text-muted-foreground'}`}>
                          {notif.title}
                        </p>
                        {!notif.read && (
                          <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        )}
                        {notif.priority !== 'normal' && notif.priority !== 'low' && (
                          <Badge className={`text-[10px] px-1.5 h-4 ${PRIORITY_BADGE[notif.priority as NotificationPriority]}`}>
                            {notif.priority}
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {timeAgo(notif.created_at)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{notif.message}</p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </Card>
      )}
    </main>
  )
}
