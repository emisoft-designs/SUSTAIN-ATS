'use client'

import { useState, useEffect } from 'react'
import { useTheme } from 'next-themes'
import { motion } from 'framer-motion'
import {
  Bell, Shield, Moon, Trash2, AlertTriangle, CheckCircle,
  Loader2, Volume2, VolumeX, Palette, Globe,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  useNotificationPreferences, useUpdateNotificationPreferences,
  useMyPreferences, useUpdateMyPreferences,
} from '@/hooks'
import type { NotificationPreferences } from '@/services/notifications.service'

// ── Notification types recruiters can mute ────────────────────────────────────
const NOTIFICATION_TYPES = [
  { id: 'new_application',    label: 'New Applications',        desc: 'When candidates apply to your job posts' },
  { id: 'stage_change',       label: 'Stage Changes',           desc: 'When a candidate advances or is moved between stages' },
  { id: 'interview_reminder', label: 'Interview Reminders',     desc: '1-hour reminders before scheduled interviews' },
  { id: 'new_message',        label: 'Candidate Messages',      desc: 'New direct messages from candidates' },
  { id: 'team_activity',      label: 'Team Activity',           desc: 'Updates from your hiring team members' },
  { id: 'weekly_digest',      label: 'Weekly Digest',           desc: 'Summary of hiring activity every Monday' },
] as const

function SwitchRow({
  id, label, desc, checked, onCheckedChange, disabled,
}: { id: string; label: string; desc: string; checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="space-y-0.5 flex-1">
        <Label htmlFor={id} className="text-sm font-medium cursor-pointer">{label}</Label>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} className="shrink-0 mt-0.5" />
    </div>
  )
}

function SettingsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-56 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  )
}

export default function RecruiterSettingsPage() {
  const { data: prefs, isLoading: notifsLoading } = useNotificationPreferences()
  const { data: userPrefs, isLoading: prefsLoading } = useMyPreferences()
  const updatePrefsMutation       = useUpdateNotificationPreferences()
  const updateUserPrefsMutation   = useUpdateMyPreferences()

  // Channel toggles
  const [emailEnabled, setEmailEnabled] = useState(true)
  const [pushEnabled,  setPushEnabled]  = useState(true)
  const [inAppEnabled, setInAppEnabled] = useState(true)

  // Muted types
  const [mutedTypes, setMutedTypes] = useState<string[]>([])

  // Quiet hours
  const [quietStart, setQuietStart] = useState('')
  const [quietEnd,   setQuietEnd]   = useState('')

  const { setTheme: applyDOMTheme } = useTheme()

  // Appearance
  const [theme,          setLocalTheme]     = useState<'light' | 'dark' | 'system'>('system')
  const [language,       setLanguage]       = useState('en')
  const [timezone,       setTimezone]       = useState('UTC')
  const [emailFrequency, setEmailFrequency] = useState<'immediately' | 'daily_digest' | 'weekly_digest' | 'never'>('immediately')

  const isLoading = notifsLoading || prefsLoading

  // Sync notification prefs
  useEffect(() => {
    if (prefs) {
      const p = prefs as NotificationPreferences
      setEmailEnabled(p.email_enabled ?? true)
      setPushEnabled(p.push_enabled ?? true)
      setInAppEnabled(p.in_app_enabled ?? true)
      setMutedTypes(p.muted_types ?? [])
      setQuietStart(p.quiet_hours_start ?? '')
      setQuietEnd(p.quiet_hours_end ?? '')
    }
  }, [prefs])

  // Sync user preferences
  useEffect(() => {
    if (userPrefs) {
      const t = (userPrefs.theme ?? 'system') as 'light' | 'dark' | 'system'
      setLocalTheme(t)
      applyDOMTheme(t)
      setLanguage(userPrefs.language ?? 'en')
      setTimezone(userPrefs.timezone ?? 'UTC')
      setEmailFrequency(userPrefs.email_frequency ?? 'immediately')
    }
  }, [userPrefs])

  function saveAppearance() {
    applyDOMTheme(theme)
    updateUserPrefsMutation.mutate(
      { theme, language, timezone, email_frequency: emailFrequency },
      {
        onSuccess: () => toast.success('Appearance preferences saved'),
        onError:   () => toast.error('Failed to save preferences'),
      }
    )
  }

  function toggleMuted(typeId: string, enabled: boolean) {
    setMutedTypes(prev => enabled ? prev.filter(t => t !== typeId) : [...prev, typeId])
  }

  function saveChannels() {
    updatePrefsMutation.mutate(
      { email_enabled: emailEnabled, push_enabled: pushEnabled, in_app_enabled: inAppEnabled },
      {
        onSuccess: () => toast.success('Channel preferences saved'),
        onError:   () => toast.error('Failed to save preferences'),
      }
    )
  }

  function saveNotifTypes() {
    updatePrefsMutation.mutate(
      { muted_types: mutedTypes },
      {
        onSuccess: () => toast.success('Notification preferences saved'),
        onError:   () => toast.error('Failed to save preferences'),
      }
    )
  }

  function saveQuietHours() {
    updatePrefsMutation.mutate(
      { quiet_hours_start: quietStart || null, quiet_hours_end: quietEnd || null },
      {
        onSuccess: () => toast.success('Quiet hours saved'),
        onError:   () => toast.error('Failed to save quiet hours'),
      }
    )
  }

  const saving = updatePrefsMutation.isPending
  const savingPrefs = updateUserPrefsMutation.isPending

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-3xl mx-auto w-full">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your account preferences and notifications</p>
      </motion.div>

      {isLoading ? <SettingsSkeleton /> : (
        <>
          {/* ── Notification Channels ─────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Bell className="w-4 h-4 text-primary" />Notification Channels
                </CardTitle>
                <CardDescription>Choose how you receive notifications</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                <SwitchRow
                  id="email-notifs"
                  label="Email Notifications"
                  desc="Receive hiring updates directly to your inbox"
                  checked={emailEnabled}
                  onCheckedChange={setEmailEnabled}
                />
                <SwitchRow
                  id="push-notifs"
                  label="Push Notifications"
                  desc="Browser and mobile push alerts"
                  checked={pushEnabled}
                  onCheckedChange={setPushEnabled}
                />
                <SwitchRow
                  id="inapp-notifs"
                  label="In-App Notifications"
                  desc="Notification bell inside the platform"
                  checked={inAppEnabled}
                  onCheckedChange={setInAppEnabled}
                />
                <div className="pt-4">
                  <Button size="sm" className="gradient-brand text-white gap-1.5" onClick={saveChannels} disabled={saving}>
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    Save Channels
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Notification Types ────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.13 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-primary" />Activity Alerts
                </CardTitle>
                <CardDescription>Enable or mute specific hiring event notifications</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                {NOTIFICATION_TYPES.map(type => (
                  <SwitchRow
                    key={type.id}
                    id={type.id}
                    label={type.label}
                    desc={type.desc}
                    checked={!mutedTypes.includes(type.id)}
                    onCheckedChange={v => toggleMuted(type.id, v)}
                  />
                ))}
                {mutedTypes.length > 0 && (
                  <div className="pt-3 pb-1 flex flex-wrap gap-1.5">
                    {mutedTypes.map(t => (
                      <Badge key={t} variant="outline" className="text-xs gap-1 text-muted-foreground">
                        <VolumeX className="w-2.5 h-2.5" />
                        {NOTIFICATION_TYPES.find(n => n.id === t)?.label ?? t}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="pt-4">
                  <Button size="sm" className="gradient-brand text-white gap-1.5" onClick={saveNotifTypes} disabled={saving}>
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    Save Preferences
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Quiet Hours ───────────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Moon className="w-4 h-4 text-primary" />Quiet Hours
                </CardTitle>
                <CardDescription>Pause all notifications during set hours</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Start time</Label>
                    <Select value={quietStart || 'none'} onValueChange={v => setQuietStart(v === 'none' ? '' : v)}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Off" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Off</SelectItem>
                        {Array.from({ length: 24 }, (_, i) => {
                          const h = String(i).padStart(2, '0')
                          return <SelectItem key={h} value={`${h}:00`}>{`${h}:00`}</SelectItem>
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">End time</Label>
                    <Select value={quietEnd || 'none'} onValueChange={v => setQuietEnd(v === 'none' ? '' : v)}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Off" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Off</SelectItem>
                        {Array.from({ length: 24 }, (_, i) => {
                          const h = String(i).padStart(2, '0')
                          return <SelectItem key={h} value={`${h}:00`}>{`${h}:00`}</SelectItem>
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button size="sm" className="gradient-brand text-white gap-1.5" onClick={saveQuietHours} disabled={saving}>
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                  Save Quiet Hours
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Appearance & Language ─────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Palette className="w-4 h-4 text-primary" />Appearance &amp; Language
                </CardTitle>
                <CardDescription>Personalise your platform experience</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Theme</Label>
                    <Select value={theme} onValueChange={v => { const t = v as typeof theme; setLocalTheme(t); applyDOMTheme(t); }}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="light">Light</SelectItem>
                        <SelectItem value="dark">Dark</SelectItem>
                        <SelectItem value="system">System default</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Language</Label>
                    <Select value={language} onValueChange={setLanguage}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="de">German</SelectItem>
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="pt">Portuguese</SelectItem>
                        <SelectItem value="ar">Arabic</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Timezone</Label>
                    <Select value={timezone} onValueChange={setTimezone}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="Africa/Lagos">Africa/Lagos (WAT)</SelectItem>
                        <SelectItem value="Africa/Nairobi">Africa/Nairobi (EAT)</SelectItem>
                        <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                        <SelectItem value="Europe/Berlin">Europe/Berlin (CET)</SelectItem>
                        <SelectItem value="America/New_York">America/New_York (ET)</SelectItem>
                        <SelectItem value="America/Los_Angeles">America/Los_Angeles (PT)</SelectItem>
                        <SelectItem value="Asia/Dubai">Asia/Dubai (GST)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Email Digest Frequency</Label>
                    <Select value={emailFrequency} onValueChange={v => setEmailFrequency(v as typeof emailFrequency)}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="immediately">Immediately</SelectItem>
                        <SelectItem value="daily_digest">Daily digest</SelectItem>
                        <SelectItem value="weekly_digest">Weekly digest</SelectItem>
                        <SelectItem value="never">Never</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button size="sm" className="gradient-brand text-white gap-1.5" onClick={saveAppearance} disabled={savingPrefs}>
                  {savingPrefs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                  Save Preferences
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Danger Zone ───────────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.23 }}>
            <Card className="border-destructive/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-4 h-4" />Danger Zone
                </CardTitle>
                <CardDescription>Irreversible actions — proceed with caution</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-destructive/20 bg-destructive/5">
                  <div>
                    <p className="text-sm font-medium">Delete Account</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Permanently remove your recruiter account, all job posts, and candidate data.
                    </p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm" className="gap-2 shrink-0">
                        <Trash2 className="w-4 h-4" />Delete Account
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete your recruiter account, all active job postings,
                          candidate pipelines, and associated records. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() => toast.error('Account deletion requires contacting support')}
                        >
                          Delete Account
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </>
      )}
    </main>
  )
}
