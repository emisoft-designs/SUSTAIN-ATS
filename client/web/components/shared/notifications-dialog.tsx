'use client'

import { useState } from 'react'
import { Bell, Check, CheckCheck, Trash2, AlertCircle, Info, Zap, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationsRead,
  useMarkSingleNotificationRead,
  useClearReadNotifications,
} from '@/hooks'
import type { Notification } from '@/services/notifications.service'
import { cn } from '@/lib/utils'

const PRIORITY_STYLES = {
  urgent: { icon: Zap,          color: 'text-red-500',    bg: 'bg-red-50 dark:bg-red-950/20' },
  high:   { icon: AlertCircle,  color: 'text-amber-500',  bg: 'bg-amber-50 dark:bg-amber-950/20' },
  normal: { icon: Info,         color: 'text-blue-500',   bg: 'bg-blue-50 dark:bg-blue-950/20' },
  low:    { icon: Info,         color: 'text-muted-foreground', bg: '' },
}

function NotificationItem({
  notification,
  onMarkRead,
}: {
  notification: Notification
  onMarkRead: (id: string) => void
}) {
  const config = PRIORITY_STYLES[notification.priority] ?? PRIORITY_STYLES.normal
  const Icon = config.icon
  const timeAgo = formatTimeAgo(notification.created_at)

  return (
    <div
      className={cn(
        'flex gap-3 p-3 rounded-lg border transition-colors',
        notification.read
          ? 'bg-transparent border-transparent'
          : `${config.bg} border-border`,
      )}
    >
      <div className={`p-1.5 rounded-full shrink-0 ${notification.read ? 'bg-muted' : config.bg}`}>
        <Icon className={`w-3.5 h-3.5 ${notification.read ? 'text-muted-foreground' : config.color}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={`text-sm font-medium leading-tight ${notification.read ? 'text-muted-foreground' : 'text-foreground'}`}>
            {notification.title}
          </p>
          {!notification.read && (
            <button
              onClick={() => onMarkRead(notification.id)}
              className="text-muted-foreground hover:text-foreground shrink-0 p-0.5 rounded transition-colors"
              title="Mark as read"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notification.message}</p>
        <p className="text-[10px] text-muted-foreground/60 mt-1">{timeAgo}</p>
      </div>
    </div>
  )
}

function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

export function NotificationsBell() {
  const { data: countData } = useUnreadNotificationCount()
  const unread = countData?.count ?? 0

  return (
    <div className="relative">
      <Bell className="w-5 h-5" />
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </div>
  )
}

export function NotificationsDialog() {
  const [open, setOpen] = useState(false)
  const { data: countData } = useUnreadNotificationCount()
  const { data: notifData, isLoading } = useNotifications()
  const markRead = useMarkSingleNotificationRead()
  const markAllRead = useMarkNotificationsRead()
  const clearRead = useClearReadNotifications()

  const unread = countData?.count ?? 0
  const notifications: Notification[] = (notifData as any)?.results ?? notifData ?? []

  const handleMarkOne = (id: string) => {
    markRead.mutate(id)
  }

  const handleMarkAll = () => {
    markAllRead.mutate({ mark_all: true })
  }

  const handleClearRead = () => {
    clearRead.mutate()
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9">
          <NotificationsBell />
          <span className="sr-only">Notifications</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
        <SheetHeader className="px-4 pt-4 pb-3 border-b">
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2 text-base">
              Notifications
              {unread > 0 && (
                <Badge className="bg-destructive text-destructive-foreground text-[10px] px-1.5 h-5">
                  {unread}
                </Badge>
              )}
            </SheetTitle>
            <div className="flex gap-1 mt-6 absolute right-2 top-3">
              {unread > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1 text-muted-foreground"
                  onClick={handleMarkAll}
                  disabled={markAllRead.isPending}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs gap-1 text-muted-foreground"
                onClick={handleClearRead}
                disabled={clearRead.isPending}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear read
              </Button>
            </div>
          </div>
          <SheetDescription className="text-xs">
            {unread > 0 ? `${unread} unread notification${unread !== 1 ? 's' : ''}` : 'All caught up!'}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="p-3 space-y-1.5">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
                <Bell className="w-10 h-10 text-muted-foreground/30" />
                <p className="text-sm font-medium text-muted-foreground">No notifications yet</p>
                <p className="text-xs text-muted-foreground">You'll be notified about important activity here.</p>
              </div>
            ) : (
              notifications.map(n => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onMarkRead={handleMarkOne}
                />
              ))
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
