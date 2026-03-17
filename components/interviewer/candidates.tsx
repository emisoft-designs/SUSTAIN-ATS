'use client';

import { useState } from 'react';
import { useInterviewProcesses } from '@/hooks';
import { InterviewProcess } from '@/types/interview.types';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { motion } from 'framer-motion';
import { Search, Users, Eye } from 'lucide-react';

const STATUS_COLORS: Record<string, string> = {
  scheduled: 'bg-blue-100 text-blue-700 border-blue-200',
  in_progress: 'bg-amber-100 text-amber-700 border-amber-200',
  completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-100 text-red-700 border-red-200',
  rescheduled: 'bg-violet-100 text-violet-700 border-violet-200',
};

function getScoreColor(score: number | null | undefined): string {
  if (score == null) return 'text-gray-400';
  if (score >= 7) return 'text-emerald-600 font-semibold';
  if (score >= 5) return 'text-amber-600 font-semibold';
  return 'text-red-600 font-semibold';
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`capitalize ${STATUS_COLORS[status] ?? 'bg-gray-100 text-gray-700'}`}
    >
      {status.replace('_', ' ')}
    </Badge>
  );
}

function StageBadge({ stage }: { stage: string }) {
  return (
    <Badge variant="secondary" className="capitalize">
      {stage.replace('_', ' ')}
    </Badge>
  );
}

function ScoreCell({ score }: { score: number | null | undefined }) {
  if (score == null) return <span className="text-gray-400 text-sm">N/A</span>;
  return <span className={`text-sm ${getScoreColor(score)}`}>{score.toFixed(1)}</span>;
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell>
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="space-y-1">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
          </TableCell>
          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
          <TableCell><Skeleton className="h-4 w-8" /></TableCell>
          <TableCell><Skeleton className="h-4 w-8" /></TableCell>
          <TableCell><Skeleton className="h-4 w-8" /></TableCell>
          <TableCell><Skeleton className="h-8 w-16 rounded" /></TableCell>
        </TableRow>
      ))}
    </>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="rounded-full bg-gray-100 p-6 mb-4">
        <Users className="h-12 w-12 text-gray-400" />
      </div>
      <h3 className="text-lg font-semibold text-gray-700 mb-1">No candidates found</h3>
      <p className="text-sm text-gray-400 max-w-xs">
        Try adjusting your search or filter to find candidates you have interviewed.
      </p>
    </div>
  );
}

export default function CandidateProfilesPage() {
  const { data: _procRaw, isLoading } = useInterviewProcesses();
  const processes = ((_procRaw as any)?.results ?? _procRaw ?? []) as InterviewProcess[];
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [selectedProcess, setSelectedProcess] = useState<InterviewProcess | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const stages = Array.from(new Set(processes.map((p) => p.stage).filter(Boolean)));

  const filtered = processes.filter((p) => {
    const matchesSearch =
      !search ||
      p.candidate_name?.toLowerCase().includes(search.toLowerCase()) ||
      p.candidate_email?.toLowerCase().includes(search.toLowerCase()) ||
      p.job_title?.toLowerCase().includes(search.toLowerCase());
    const matchesStage = stageFilter === 'all' || p.stage === stageFilter;
    return matchesSearch && matchesStage;
  });

  function openDialog(process: InterviewProcess) {
    setSelectedProcess(process);
    setDialogOpen(true);
  }

  const li = selectedProcess?.live_interview;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="font-['Syne'] text-3xl font-bold text-gray-900">
            Candidate Profiles
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {isLoading ? '...' : `${processes.length} candidate${processes.length !== 1 ? 's' : ''} interviewed`}
          </p>
        </div>
      </motion.div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search by name, email or job..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {stages.map((s) => (
              <SelectItem key={s} value={s}>
                {s.replace('_', ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="min-w-[200px]">Candidate</TableHead>
                  <TableHead className="min-w-[140px]">Job Title</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">AI Score</TableHead>
                  <TableHead className="text-right">Human Score</TableHead>
                  <TableHead className="text-right">Final Score</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <SkeletonRows />
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8}>
                      <EmptyState />
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((process) => {
                    const lv = process.live_interview;
                    return (
                      <TableRow key={process.id} className="hover:bg-gray-50/50 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9">
                              <AvatarImage src={process.candidate_avatar} alt={process.candidate_name} />
                              <AvatarFallback className="text-xs bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                                {getInitials(process.candidate_name ?? '?')}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-medium text-gray-900 leading-tight">
                                {process.candidate_name}
                              </p>
                              <p className="text-xs text-gray-400">{process.candidate_email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-gray-700">{process.job_title ?? '—'}</span>
                        </TableCell>
                        <TableCell>
                          <StageBadge stage={process.stage ?? 'unknown'} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={process.status ?? 'unknown'} />
                        </TableCell>
                        <TableCell className="text-right">
                          <ScoreCell score={lv?.ai_score} />
                        </TableCell>
                        <TableCell className="text-right">
                          <ScoreCell score={lv?.human_score} />
                        </TableCell>
                        <TableCell className="text-right">
                          <ScoreCell score={lv?.final_score} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDialog(process)}
                            className="gap-1"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Candidate Detail Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-['Syne'] text-xl">Candidate Details</DialogTitle>
          </DialogHeader>

          {selectedProcess && (
            <ScrollArea className="flex-1 pr-2">
              <div className="space-y-6">
                {/* Candidate Info */}
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarImage src={selectedProcess.candidate_avatar} />
                    <AvatarFallback className="text-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                      {getInitials(selectedProcess.candidate_name ?? '?')}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {selectedProcess.candidate_name}
                    </h3>
                    <p className="text-sm text-gray-500">{selectedProcess.candidate_email}</p>
                    <div className="flex gap-2 mt-2">
                      <StageBadge stage={selectedProcess.stage ?? 'unknown'} />
                      <StatusBadge status={selectedProcess.status ?? 'unknown'} />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Job Info */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">Job Title</p>
                    <p className="font-medium text-gray-800">{selectedProcess.job_title ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">Stage</p>
                    <p className="font-medium text-gray-800 capitalize">
                      {selectedProcess.stage?.replace('_', ' ') ?? '—'}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Interview Questions */}
                {selectedProcess?.questions && selectedProcess.questions.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-gray-800 mb-3">Interview Questions</h4>
                    <div className="space-y-3">
                      {selectedProcess.questions.map((q: any, idx: number) => (
                        <div key={idx} className="border rounded-lg p-3 bg-gray-50">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-xs text-gray-400 font-mono">Q{idx + 1}</span>
                            {q.category && (
                              <Badge variant="outline" className="text-xs">
                                {q.category}
                              </Badge>
                            )}
                            {q.difficulty && (
                              <Badge
                                variant="outline"
                                className={`text-xs ${
                                  q.difficulty === 'hard'
                                    ? 'border-red-200 text-red-600'
                                    : q.difficulty === 'medium'
                                    ? 'border-amber-200 text-amber-600'
                                    : 'border-emerald-200 text-emerald-600'
                                }`}
                              >
                                {q.difficulty}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-gray-700">{q.text ?? q.question}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Separator />

                {/* Scores */}
                <div>
                  <h4 className="font-semibold text-gray-800 mb-3">Scores</h4>
                  <div className="space-y-3">
                    {[
                      { label: 'AI Score', value: li?.ai_score },
                      { label: 'Human Score', value: li?.human_score },
                      { label: 'Final Score', value: li?.final_score },
                    ].map(({ label, value }) => (
                      <div key={label}>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-sm text-gray-600">{label}</span>
                          <span className={`text-sm font-semibold ${getScoreColor(value)}`}>
                            {value != null ? `${value.toFixed(1)} / 10` : 'N/A'}
                          </span>
                        </div>
                        <Progress
                          value={value != null ? (value / 10) * 100 : 0}
                          className="h-2"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Panelists */}
                {li?.panelists && li.panelists.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="font-semibold text-gray-800 mb-3">Panelists</h4>
                      <div className="flex flex-wrap gap-2">
                        {li.panelists.map((p: any, i: number) => (
                          <div key={i} className="flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={p.avatar} />
                              <AvatarFallback className="text-xs">
                                {getInitials(p.name ?? '?')}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-xs font-medium text-gray-700">{p.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Notes */}
                {li?.notes && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="font-semibold text-gray-800 mb-2">Interview Notes</h4>
                      <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 leading-relaxed">
                        {li.notes}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
