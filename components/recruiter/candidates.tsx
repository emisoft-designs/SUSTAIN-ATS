'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Search, Users, MapPin, Briefcase, MessageSquare, Eye,
  RefreshCw, CheckCircle2, XCircle, Clock, Shield,
  ChevronUp, ChevronDown, ChevronsUpDown, Star, GraduationCap,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { useCandidateProfiles } from '@/hooks'
import type { CandidateProfile } from '@/types'

// ── Helpers ───────────────────────────────────────────────────────────────────
const STAGE_ORDER = ['applied', 'screening', 'background', 'assessment', 'video_intro', 'interview', 'offer', 'hired']

function stageProgress(stage: string): number {
  const idx = STAGE_ORDER.indexOf(stage)
  if (idx === -1) return 0
  return Math.round(((idx + 1) / STAGE_ORDER.length) * 100)
}

function completionPct(profile: any): number {
  if (profile.profile_completed) return 100
  const checks = [
    !!profile.headline, !!profile.bio, !!profile.phone, !!profile.location,
    (profile.skills ?? []).length > 0,
    (profile.experiences ?? []).length > 0,
    (profile.education ?? []).length > 0,
    !!profile.resume_url,
  ]
  return Math.round(checks.filter(Boolean).length / checks.length * 100)
}

const VERIFY_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  verified:      { label: 'Verified',    icon: CheckCircle2, color: 'text-emerald-600' },
  pending:       { label: 'Pending',     icon: Clock,        color: 'text-amber-500'   },
  in_progress:   { label: 'In Progress', icon: Clock,        color: 'text-blue-500'    },
  failed:        { label: 'Failed',      icon: XCircle,      color: 'text-red-500'     },
  manual_review: { label: 'Review',      icon: Shield,       color: 'text-violet-500'  },
}

// ── Sortable Column Header ────────────────────────────────────────────────────
function SortHead({
  label, field, sortBy, setSortBy,
}: {
  label: string
  field: string
  sortBy: { field: string; dir: 'asc' | 'desc' }
  setSortBy: (s: { field: string; dir: 'asc' | 'desc' }) => void
}) {
  const active = sortBy.field === field
  const toggle = () => setSortBy({ field, dir: active && sortBy.dir === 'asc' ? 'desc' : 'asc' })
  return (
    <TableHead className="cursor-pointer select-none" onClick={toggle}>
      <div className="flex items-center gap-1">
        {label}
        {active
          ? sortBy.dir === 'asc'
            ? <ChevronUp className="w-3 h-3" />
            : <ChevronDown className="w-3 h-3" />
          : <ChevronsUpDown className="w-3 h-3 text-muted-foreground/50" />
        }
      </div>
    </TableHead>
  )
}

// ── Profile Detail Dialog ─────────────────────────────────────────────────────
function CandidateDetailDialog({
  profile, open, onClose,
}: {
  profile: any | null
  open: boolean
  onClose: () => void
}) {
  if (!profile) return null
  const name = profile.full_name ?? profile.user_data?.full_name ?? 'Candidate'
  const initials = name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
  const pct = completionPct(profile)
  const verify = VERIFY_CONFIG[profile.verification_status] ?? VERIFY_CONFIG.pending
  const VerifyIcon = verify.icon

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl w-full max-h-[90vh] flex flex-col p-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16 shrink-0">
              <AvatarImage src={profile.avatar_url} />
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-xl">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <DialogTitle className="text-lg">{name}</DialogTitle>
              <DialogDescription className="mt-0.5">{profile.headline || 'No headline'}</DialogDescription>
              <div className="flex flex-wrap items-center gap-3 mt-2">
                {profile.location && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-3 h-3" />{profile.location}
                  </span>
                )}
                {profile.total_experience_years > 0 && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Briefcase className="w-3 h-3" />{profile.total_experience_years}y exp
                  </span>
                )}
                <span className={`text-xs flex items-center gap-1 font-medium ${verify.color}`}>
                  <VerifyIcon className="w-3 h-3" />{verify.label}
                </span>
                {profile.is_open_to_work && (
                  <Badge className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200">Open to work</Badge>
                )}
              </div>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-6">
            {/* Profile Completion */}
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium">Profile Completion</span>
                <span className={`font-semibold ${pct === 100 ? 'text-emerald-600' : pct >= 70 ? 'text-blue-600' : 'text-amber-600'}`}>{pct}%</span>
              </div>
              <Progress value={pct} className="h-2" />
            </div>

            <Separator />

            {/* Summary */}
            {profile.bio && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Professional Summary</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{profile.bio}</p>
              </div>
            )}

            {/* Skills */}
            {(profile.skills ?? []).length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Skills</h4>
                <div className="flex flex-wrap gap-1.5">
                  {(profile.skills ?? []).map((s: any) => (
                    <Badge key={s.id} variant="secondary" className="text-xs capitalize">
                      {s.skill?.name ?? s.name} · {s.level}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Experience */}
            {(profile.experiences ?? []).length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-3">Experience</h4>
                <div className="space-y-3">
                  {(profile.experiences ?? []).map((exp: any) => (
                    <div key={exp.id} className="flex gap-3">
                      <div className="p-1.5 bg-muted rounded-md shrink-0 mt-0.5">
                        <Briefcase className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{exp.title}</p>
                        <p className="text-xs text-muted-foreground">{exp.company}{exp.location ? ` · ${exp.location}` : ''}</p>
                        <p className="text-xs text-muted-foreground">{exp.start_date} – {exp.current ? 'Present' : exp.end_date}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Education */}
            {(profile.education ?? []).length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Education</h4>
                <div className="space-y-2">
                  {(profile.education ?? []).map((edu: any) => (
                    <div key={edu.id} className="flex gap-3">
                      <div className="p-1.5 bg-muted rounded-md shrink-0 mt-0.5">
                        <GraduationCap className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{edu.degree}{edu.field_of_study ? ` in ${edu.field_of_study}` : ''}</p>
                        <p className="text-xs text-muted-foreground">{edu.school} · {edu.start_year} – {edu.end_year ?? 'Present'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="px-6 py-4 border-t flex gap-2">
          <Button variant="outline" className="flex-1 gap-2" asChild>
            <a href="/recruiter/messages"><MessageSquare className="w-4 h-4" />Message</a>
          </Button>
          {profile.resume_url && (
            <Button className="flex-1 gradient-brand text-white gap-2" asChild>
              <a href={profile.resume_url} target="_blank" rel="noopener noreferrer"><Eye className="w-4 h-4" />View CV</a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
type SortField = 'name' | 'experience' | 'completion' | 'stage'

export default function RecruiterCandidatesPage() {
  const [search, setSearch]           = useState('')
  const [openToWork, setOpenToWork]   = useState('all')
  const [verifyFilter, setVerifyFilter] = useState('all')
  const [selected, setSelected]       = useState<any | null>(null)
  const [sortBy, setSortBy]           = useState<{ field: SortField; dir: 'asc' | 'desc' }>({ field: 'name', dir: 'asc' })

  const { data, isLoading, isFetching } = useCandidateProfiles({
    ...(search && { search }),
    ...(openToWork === 'open' && { is_open_to_work: true }),
    ...(verifyFilter !== 'all' && { verification_status: verifyFilter }),
  } as any)

  const candidates: any[] = (data as any)?.results ?? data ?? []

  const sorted = useMemo(() => {
    const arr = [...candidates]
    arr.sort((a, b) => {
      let cmp = 0
      if (sortBy.field === 'name')       cmp = (a.full_name ?? '').localeCompare(b.full_name ?? '')
      if (sortBy.field === 'experience') cmp = (a.total_experience_years ?? 0) - (b.total_experience_years ?? 0)
      if (sortBy.field === 'completion') cmp = completionPct(a) - completionPct(b)
      return sortBy.dir === 'asc' ? cmp : -cmp
    })
    return arr
  }, [candidates, sortBy])

  // Quick stats
  const openCount   = candidates.filter(c => c.is_open_to_work).length
  const verifiedCnt = candidates.filter(c => c.verification_status === 'verified').length
  const avgCompletion = candidates.length
    ? Math.round(candidates.reduce((s, c) => s + completionPct(c), 0) / candidates.length)
    : 0

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Candidates</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? 'Loading...' : `${(data as any)?.count ?? candidates.length} candidates in pool`}
            {isFetching && !isLoading && <RefreshCw className="w-3 h-3 inline ml-1.5 animate-spin" />}
          </p>
        </div>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total',        value: String((data as any)?.count ?? candidates.length), icon: Users,       color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950' },
          { label: 'Open to Work', value: String(openCount),                                  icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950' },
          { label: 'Verified',     value: String(verifiedCnt),                                icon: Shield,      color: 'text-violet-600',  bg: 'bg-violet-50 dark:bg-violet-950' },
          { label: 'Avg. Profile', value: `${avgCompletion}%`,                                icon: Star,        color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950' },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-3 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${s.bg} shrink-0`}>
                <s.icon className={`w-4 h-4 ${s.color}`} />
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
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, skill, location..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Select value={openToWork} onValueChange={setOpenToWork}>
          <SelectTrigger className="w-full sm:w-40 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All candidates</SelectItem>
            <SelectItem value="open">Open to work</SelectItem>
          </SelectContent>
        </Select>
        <Select value={verifyFilter} onValueChange={setVerifyFilter}>
          <SelectTrigger className="w-full sm:w-40 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="verified">Verified</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Datatable */}
      {isLoading ? (
        <Card>
          <CardContent className="p-0">
            <div className="space-y-0 divide-y">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="flex items-center gap-4 px-6 py-4">
                  <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-64" />
                  </div>
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-7 w-16" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : sorted.length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
            <Users className="w-12 h-12 text-muted-foreground/30" />
            <p className="font-medium text-muted-foreground">No candidates found</p>
            <p className="text-sm text-muted-foreground">Try adjusting your search or filters.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <SortHead label="Candidate" field="name" sortBy={sortBy} setSortBy={setSortBy as any} />
                  <TableHead className="hidden sm:table-cell">Location</TableHead>
                  <SortHead label="Exp." field="experience" sortBy={sortBy} setSortBy={setSortBy as any} />
                  <TableHead className="hidden lg:table-cell">Top Skills</TableHead>
                  <SortHead label="Profile" field="completion" sortBy={sortBy} setSortBy={setSortBy as any} />
                  <TableHead>Verification</TableHead>
                  <TableHead className="w-20">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((profile, i) => {
                  const name    = profile.full_name ?? profile.user_data?.full_name ?? 'Candidate'
                  const initials = name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
                  const pct     = completionPct(profile)
                  const verify  = VERIFY_CONFIG[profile.verification_status] ?? VERIFY_CONFIG.pending
                  const VIcon   = verify.icon
                  const skills  = (profile.skills ?? []).slice(0, 3)

                  return (
                    <motion.tr
                      key={profile.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.03, 0.3) }}
                      className="hover:bg-muted/30 transition-colors cursor-pointer border-b"
                      onClick={() => setSelected(profile)}
                    >
                      {/* Candidate */}
                      <TableCell>
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-9 w-9 shrink-0">
                            <AvatarImage src={profile.avatar_url} />
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{initials}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{name}</p>
                            <p className="text-xs text-muted-foreground truncate max-w-[180px]">{profile.headline || 'No headline'}</p>
                            {profile.is_open_to_work && (
                              <Badge className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200 mt-0.5 h-4 px-1.5">
                                Open to work
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      {/* Location */}
                      <TableCell className="hidden sm:table-cell">
                        {profile.location
                          ? <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="w-3 h-3 shrink-0" />{profile.location}
                            </span>
                          : <span className="text-xs text-muted-foreground">—</span>
                        }
                      </TableCell>

                      {/* Experience */}
                      <TableCell>
                        <span className="text-sm font-medium whitespace-nowrap">
                          {profile.total_experience_years > 0 ? `${profile.total_experience_years}y` : '—'}
                        </span>
                      </TableCell>

                      {/* Skills */}
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {skills.length > 0
                            ? skills.map((s: any) => (
                                <Badge key={s.id} variant="secondary" className="text-[11px] px-1.5 py-0 capitalize">
                                  {s.skill?.name ?? s.name}
                                </Badge>
                              ))
                            : <span className="text-xs text-muted-foreground">—</span>
                          }
                          {(profile.skills ?? []).length > 3 && (
                            <span className="text-xs text-muted-foreground">+{(profile.skills ?? []).length - 3}</span>
                          )}
                        </div>
                      </TableCell>

                      {/* Profile Completion */}
                      <TableCell>
                        <div className="space-y-1 min-w-[90px]">
                          <div className="flex justify-between text-xs">
                            <span className={`font-semibold ${pct === 100 ? 'text-emerald-600' : pct >= 70 ? 'text-blue-600' : 'text-amber-600'}`}>
                              {pct}%
                            </span>
                          </div>
                          <Progress value={pct} className="h-1.5" />
                        </div>
                      </TableCell>

                      {/* Verification */}
                      <TableCell>
                        <span className={`text-xs flex items-center gap-1 font-medium whitespace-nowrap ${verify.color}`}>
                          <VIcon className="w-3 h-3 shrink-0" />
                          <span className="hidden sm:inline">{verify.label}</span>
                        </span>
                      </TableCell>

                      {/* Actions */}
                      <TableCell onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm" variant="outline"
                            className="h-7 text-xs gap-1 px-2"
                            onClick={() => setSelected(profile)}
                          >
                            <Eye className="w-3 h-3" />
                            <span className="hidden sm:inline">View</span>
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" asChild>
                            <a href="/recruiter/messages" onClick={e => e.stopPropagation()}>
                              <MessageSquare className="w-3.5 h-3.5" />
                            </a>
                          </Button>
                        </div>
                      </TableCell>
                    </motion.tr>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Profile Detail Dialog */}
      <CandidateDetailDialog
        profile={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </main>
  )
}
