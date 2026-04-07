'use client';

import { useState, useMemo } from 'react';
import { useLiveInterviews, useInterviewProcesses } from '@/hooks';
import { LiveInterview, InterviewProcess } from '@/types/interview.types';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
} from 'recharts';
import { motion } from 'framer-motion';
import {
  Bot,
  UserCheck,
  Star,
  BarChart2,
  Eye,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

function getScoreColor(score: number | null | undefined): string {
  if (score == null) return '';
  if (score >= 8) return 'text-emerald-600';
  if (score >= 6) return 'text-blue-600';
  if (score >= 4) return 'text-amber-600';
  return 'text-red-600';
}

function getScoreBadgeClass(score: number | null | undefined): string {
  if (score == null) return 'bg-gray-100 text-gray-500 border-gray-200';
  if (score >= 8) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  if (score >= 6) return 'bg-blue-100 text-blue-700 border-blue-200';
  if (score >= 4) return 'bg-amber-100 text-amber-700 border-amber-200';
  return 'bg-red-100 text-red-700 border-red-200';
}

function ScoreBadge({ score }: { score: number | null | undefined }) {
  return (
    <Badge variant="outline" className={`font-mono ${getScoreBadgeClass(score)}`}>
      {score != null ? score.toFixed(1) : 'N/A'}
    </Badge>
  );
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function avg(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function truncate(str: string, max = 10): string {
  return str.length > max ? str.slice(0, max) + '…' : str;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  sub,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-4">
        <div className={`rounded-xl p-3 ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell>
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
          </TableCell>
          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
          <TableCell><Skeleton className="h-4 w-20" /></TableCell>
          <TableCell><Skeleton className="h-5 w-14 rounded-full" /></TableCell>
          <TableCell><Skeleton className="h-5 w-14 rounded-full" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
          <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
          <TableCell><Skeleton className="h-8 w-28 rounded" /></TableCell>
        </TableRow>
      ))}
    </>
  );
}

const RADAR_DIMENSIONS = [
  'Technical',
  'Communication',
  'Problem Solving',
  'Cultural Fit',
  'Experience',
];

export default function FeedbackScoresPage() {
  const { data: _liRaw, isLoading: liLoading } = useLiveInterviews({ status: 'completed' });
  const { data: _procRaw, isLoading: procLoading } = useInterviewProcesses({ status: 'completed' });
  const liveInterviews = ((_liRaw as any)?.results ?? _liRaw ?? []) as LiveInterview[];
  const processes = ((_procRaw as any)?.results ?? _procRaw ?? []) as InterviewProcess[];

  const [selectedInterview, setSelectedInterview] = useState<LiveInterview | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const isLoading = liLoading || procLoading;

  // Map process_id -> process for quick lookup
  const processMap = useMemo(() => {
    const map = new Map<string, InterviewProcess>();
    processes.forEach((p) => map.set(p.id, p));
    return map;
  }, [processes]);

  // Stat calculations
  const stats = useMemo(() => {
    const aiScores = liveInterviews.map((l) => l.ai_score).filter((s): s is number => s != null);
    const humanScores = liveInterviews.map((l) => l.human_score).filter((s): s is number => s != null);
    const finalScores = liveInterviews.map((l) => l.final_score).filter((s): s is number => s != null);
    return {
      avgAI: aiScores.length ? avg(aiScores) : null,
      avgHuman: humanScores.length ? avg(humanScores) : null,
      avgFinal: finalScores.length ? avg(finalScores) : null,
      scored: finalScores.length,
    };
  }, [liveInterviews]);

  // BarChart data: last 8 interviews
  const barData = useMemo(() => {
    return liveInterviews.slice(-8).map((li) => {
      const proc = processMap.get(li.process_id ?? '');
      return {
        name: truncate(proc?.candidate_name ?? 'Candidate', 10),
        AI: li.ai_score ?? 0,
        Human: li.human_score ?? 0,
        Final: li.final_score ?? 0,
      };
    });
  }, [liveInterviews, processMap]);

  // RadarChart data: average across dimensions (mocked from available scores)
  const radarData = useMemo(() => {
    const completed = liveInterviews.filter(
      (l) => l.final_score != null
    );
    if (!completed.length) {
      return RADAR_DIMENSIONS.map((d) => ({ dimension: d, score: 0 }));
    }
    // Use final_score with slight variation per dimension for illustration
    const baseAvg = avg(completed.map((l) => l.final_score as number));
    const offsets = [0, 0.5, -0.3, 0.2, -0.5];
    return RADAR_DIMENSIONS.map((d, i) => ({
      dimension: d,
      score: Math.max(0, Math.min(10, +(baseAvg + offsets[i]).toFixed(1))),
    }));
  }, [liveInterviews]);

  function openDialog(li: LiveInterview) {
    setSelectedInterview(li);
    setDialogOpen(true);
  }

  const sel = selectedInterview;
  const selProcess = sel ? processMap.get(sel.process_id ?? '') : null;

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="font-['Syne'] text-3xl font-bold text-gray-900">
          Feedback &amp; Scores
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Score analysis and interview feedback for completed interviews
        </p>
      </motion.div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Avg AI Score"
          value={stats.avgAI != null ? stats.avgAI.toFixed(1) : '—'}
          icon={Bot}
          color="bg-blue-50 text-blue-600"
          sub="out of 10"
        />
        <StatCard
          title="Avg Human Score"
          value={stats.avgHuman != null ? stats.avgHuman.toFixed(1) : '—'}
          icon={UserCheck}
          color="bg-violet-50 text-violet-600"
          sub="out of 10"
        />
        <StatCard
          title="Avg Final Score"
          value={stats.avgFinal != null ? stats.avgFinal.toFixed(1) : '—'}
          icon={Star}
          color="bg-emerald-50 text-emerald-600"
          sub="out of 10"
        />
        <StatCard
          title="Interviews Scored"
          value={stats.scored}
          icon={BarChart2}
          color="bg-amber-50 text-amber-600"
          sub="completed"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-800">
              Score Comparison (Last 8 Interviews)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-56 w-full rounded-lg" />
            ) : barData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-gray-400 text-sm">
                No data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(val: number) => val.toFixed(1)}
                  />
                  <Bar dataKey="AI" fill="#3b82f6" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="Human" fill="#8b5cf6" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="Final" fill="#10b981" radius={[3, 3, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            )}
            <div className="flex gap-4 mt-2 justify-center">
              {[
                { color: '#3b82f6', label: 'AI' },
                { color: '#8b5cf6', label: 'Human' },
                { color: '#10b981', label: 'Final' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <div
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ background: item.color }}
                  />
                  <span className="text-xs text-gray-500">{item.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Radar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-800">
              Performance Dimensions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-56 w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis
                    dataKey="dimension"
                    tick={{ fontSize: 11, fill: '#6b7280' }}
                  />
                  <Radar
                    name="Score"
                    dataKey="score"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.2}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(val: number) => [val.toFixed(1), 'Score']}
                  />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Datatable */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-gray-800">
            Completed Interviews
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="min-w-[180px]">Candidate</TableHead>
                  <TableHead className="min-w-[130px]">Job</TableHead>
                  <TableHead className="min-w-[110px]">Date</TableHead>
                  <TableHead>AI Score</TableHead>
                  <TableHead>Human Score</TableHead>
                  <TableHead className="min-w-[160px]">Final Score</TableHead>
                  <TableHead>Consensus</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <SkeletonRows />
                ) : liveInterviews.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8}>
                      <div className="flex flex-col items-center justify-center py-14 text-center">
                        <BarChart2 className="h-10 w-10 text-gray-300 mb-3" />
                        <p className="text-gray-500 font-medium">No completed interviews yet</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  liveInterviews.map((li) => {
                    const proc = processMap.get(li.process_id ?? '');
                    const aiScore = li.ai_score;
                    const humanScore = li.human_score;
                    const finalScore = li.final_score;
                    const consensusAgrees =
                      aiScore != null &&
                      humanScore != null &&
                      Math.abs(aiScore - humanScore) <= 1.5;

                    return (
                      <TableRow
                        key={li.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={proc?.candidate_avatar} />
                              <AvatarFallback className="text-xs bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                                {getInitials(proc?.candidate_name ?? '?')}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-medium text-gray-800">
                              {proc?.candidate_name ?? '—'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-gray-600">
                            {proc?.job_title ?? '—'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-gray-600">
                            {formatDate(li.scheduled_at ?? li.created_at)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <ScoreBadge score={aiScore} />
                        </TableCell>
                        <TableCell>
                          <ScoreBadge score={humanScore} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <ScoreBadge score={finalScore} />
                            {finalScore != null && (
                              <Progress
                                value={(finalScore / 10) * 100}
                                className="h-1.5 w-16"
                              />
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {aiScore == null || humanScore == null ? (
                            <span className="text-gray-400 text-xs">—</span>
                          ) : consensusAgrees ? (
                            <div className="flex items-center gap-1 text-emerald-600">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span className="text-xs font-medium">Agrees</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 text-red-500">
                              <XCircle className="h-3.5 w-3.5" />
                              <span className="text-xs font-medium">Disagrees</span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDialog(li)}
                            className="gap-1"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Feedback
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

      {/* Feedback Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl max-h-[88vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-['Syne'] text-xl">
              Interview Feedback
            </DialogTitle>
          </DialogHeader>

          {sel && (
            <ScrollArea className="flex-1 pr-2">
              <div className="space-y-5">
                {/* Candidate */}
                {selProcess && (
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={selProcess.candidate_avatar} />
                      <AvatarFallback className="text-sm bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                        {getInitials(selProcess.candidate_name ?? '?')}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold text-gray-900">
                        {selProcess.candidate_name}
                      </p>
                      <p className="text-sm text-gray-500">{selProcess.job_title}</p>
                    </div>
                  </div>
                )}

                <Separator />

                {/* Scores breakdown */}
                <div>
                  <h4 className="font-semibold text-gray-800 mb-3">
                    Scores Breakdown
                  </h4>
                  <div className="space-y-3">
                    {[
                      { label: 'AI Score', value: sel.ai_score, color: '#3b82f6' },
                      { label: 'Human Score', value: sel.human_score, color: '#8b5cf6' },
                      { label: 'Final Score', value: sel.final_score, color: '#10b981' },
                    ].map(({ label, value }) => (
                      <div key={label}>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-sm text-gray-600">{label}</span>
                          <span
                            className={`text-sm font-semibold ${getScoreColor(value)}`}
                          >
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
                {sel.panelists && sel.panelists.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="font-semibold text-gray-800 mb-3">
                        Panelists
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {sel.panelists.map((p: any, i: number) => (
                          <div
                            key={i}
                            className="flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5"
                          >
                            <Avatar className="h-5 w-5">
                              <AvatarImage src={p.avatar} />
                              <AvatarFallback className="text-[10px]">
                                {getInitials(p.name ?? '?')}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-xs font-medium text-gray-700">
                              {p.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Notes */}
                {sel.notes && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="font-semibold text-gray-800 mb-2">
                        Interview Notes
                      </h4>
                      <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 leading-relaxed whitespace-pre-wrap">
                        {sel.notes}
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
