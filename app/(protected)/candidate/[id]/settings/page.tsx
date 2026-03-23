// client/app/(protected)/candidate/[id]/settings/page.tsx

'use client'

import { useState, useEffect } from 'react'
import { useTheme } from 'next-themes'
import { motion } from 'framer-motion'
import {
  Bell, Shield, Mail, Smartphone, Monitor, Moon, Trash2,
  CheckCircle, Loader2, Volume2, VolumeX, Palette,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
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
import { useMyProfile, useUpdateMyProfile } from '@/hooks'
import type { NotificationPreferences } from '@/services/notifications.service'

// ── Notification types the user can mute ─────────────────────────────────────
const NOTIFICATION_TYPES = [
  { id: 'application_update',  label: 'Application status updates',  desc: 'Stage changes across all your applications' },
  { id: 'interview_reminder',  label: 'Interview reminders',         desc: '24-hour and 1-hour reminders before interviews' },
  { id: 'job_recommendation',  label: 'Job recommendations',         desc: 'AI-matched openings tailored to your profile' },
  { id: 'new_message',         label: 'Recruiter messages',          desc: 'New direct messages from recruiters' },
  { id: 'offer_received',      label: 'Offer notifications',         desc: 'When an offer is extended for a position' },
] as const

type MutedType = typeof NOTIFICATION_TYPES[number]['id']

function SwitchRow({
  label, desc, checked, onCheckedChange, disabled,
}: { label: string; desc: string; checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="space-y-0.5 flex-1">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} className="shrink-0 mt-0.5" />
    </div>
  )
}

function SettingsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-48 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  )
}

export default function CandidateSettingsPage() {
  const { data: prefs, isLoading: prefsLoading }       = useNotificationPreferences()
  const { data: userPrefs, isLoading: userPrefsLoading } = useMyPreferences()
  const { data: profile, isLoading: profileLoading }   = useMyProfile()
  const updatePrefsMutation     = useUpdateNotificationPreferences()
  const updateUserPrefsMutation = useUpdateMyPreferences()
  const updateProfileMutation   = useUpdateMyProfile()

  // Notification prefs
  const [emailEnabled,   setEmailEnabled]   = useState(true)
  const [pushEnabled,    setPushEnabled]    = useState(true)
  const [inAppEnabled,   setInAppEnabled]   = useState(true)
  const [mutedTypes,     setMutedTypes]     = useState<string[]>([])
  const [quietStart,     setQuietStart]     = useState<string>('')
  const [quietEnd,       setQuietEnd]       = useState<string>('')
  const [openToWork,     setOpenToWork]     = useState(false)

  const { setTheme: applyDOMTheme } = useTheme()

  // Appearance prefs
  const [theme,          setLocalTheme]     = useState<'light' | 'dark' | 'system'>('system')
  const [language,       setLanguage]       = useState('en')
  const [timezone,       setTimezone]       = useState('UTC')
  const [emailFrequency, setEmailFrequency] = useState<'immediately' | 'daily_digest' | 'weekly_digest' | 'never'>('immediately')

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

  // Sync user appearance prefs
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

  useEffect(() => {
    if (profile) {
      setOpenToWork((profile as any).is_open_to_work ?? false)
    }
  }, [profile])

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
    setMutedTypes(prev =>
      enabled ? prev.filter(t => t !== typeId) : [...prev, typeId]
    )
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
        onSuccess: () => toast.success('Notification types saved'),
        onError:   () => toast.error('Failed to save preferences'),
      }
    )
  }

  function saveQuietHours() {
    updatePrefsMutation.mutate(
      {
        quiet_hours_start: quietStart || null,
        quiet_hours_end:   quietEnd || null,
      },
      {
        onSuccess: () => toast.success('Quiet hours saved'),
        onError:   () => toast.error('Failed to save quiet hours'),
      }
    )
  }

  function saveOpenToWork(value: boolean) {
    setOpenToWork(value)
    updateProfileMutation.mutate(
      { is_open_to_work: value },
      {
        onSuccess: () => toast.success(value ? '"Open to Work" enabled' : '"Open to Work" disabled'),
        onError:   () => {
          setOpenToWork(!value)
          toast.error('Failed to update status')
        },
      }
    )
  }

  const isLoading = prefsLoading || profileLoading || userPrefsLoading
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
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Bell className="w-4 h-4 text-primary" />Notification Channels
                </CardTitle>
                <CardDescription>Choose how you receive notifications</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                <SwitchRow
                  label="Email notifications"
                  desc="Receive updates directly to your email inbox"
                  checked={emailEnabled}
                  onCheckedChange={setEmailEnabled}
                />
                <SwitchRow
                  label="Push notifications"
                  desc="Browser and mobile push alerts"
                  checked={pushEnabled}
                  onCheckedChange={setPushEnabled}
                />
                <SwitchRow
                  label="In-app notifications"
                  desc="Notification bell inside the platform"
                  checked={inAppEnabled}
                  onCheckedChange={setInAppEnabled}
                />
                <div className="pt-4">
                  <Button
                    size="sm"
                    className="gradient-brand text-white gap-1.5"
                    onClick={saveChannels}
                    disabled={updatePrefsMutation.isPending}
                  >
                    {updatePrefsMutation.isPending
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <CheckCircle className="w-3.5 h-3.5" />}
                    Save Channels
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Notification Types ────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-primary" />Notification Types
                </CardTitle>
                <CardDescription>Enable or mute specific activity alerts</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                {NOTIFICATION_TYPES.map(type => (
                  <SwitchRow
                    key={type.id}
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
                  <Button
                    size="sm"
                    className="gradient-brand text-white gap-1.5"
                    onClick={saveNotifTypes}
                    disabled={updatePrefsMutation.isPending}
                  >
                    {updatePrefsMutation.isPending
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <CheckCircle className="w-3.5 h-3.5" />}
                    Save Preferences
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Quiet Hours ───────────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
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
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Off" />
                      </SelectTrigger>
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
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Off" />
                      </SelectTrigger>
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
                <Button
                  size="sm"
                  className="gradient-brand text-white gap-1.5"
                  onClick={saveQuietHours}
                  disabled={updatePrefsMutation.isPending}
                >
                  {updatePrefsMutation.isPending
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <CheckCircle className="w-3.5 h-3.5" />}
                  Save Quiet Hours
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Appearance & Language ─────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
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
                <Button
                  size="sm"
                  className="gradient-brand text-white gap-1.5"
                  onClick={saveAppearance}
                  disabled={savingPrefs}
                >
                  {savingPrefs
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <CheckCircle className="w-3.5 h-3.5" />}
                  Save Preferences
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Privacy ───────────────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Shield className="w-4 h-4 text-primary" />Privacy & Visibility
                </CardTitle>
                <CardDescription>Control how recruiters discover your profile</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                <SwitchRow
                  label="Open to Work"
                  desc='Display the "Open to Work" badge and allow recruiter discovery'
                  checked={openToWork}
                  onCheckedChange={saveOpenToWork}
                  disabled={updateProfileMutation.isPending}
                />
              </CardContent>
            </Card>
          </motion.div>

          {/* ── Danger Zone ───────────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <Card className="border-destructive/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-destructive">
                  <Trash2 className="w-4 h-4" />Danger Zone
                </CardTitle>
                <CardDescription>Irreversible actions — proceed with caution</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-destructive/20 bg-destructive/5">
                  <div>
                    <p className="text-sm font-medium">Delete Account</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Permanently remove your account and all associated data. This cannot be undone.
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
                          This will permanently delete your account, all applications, interview data,
                          and profile information. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() => toast.error('Please contact support to delete your account.')}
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
