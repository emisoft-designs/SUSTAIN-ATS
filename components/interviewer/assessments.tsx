'use client';

import { useState, useMemo } from 'react';
import { useWrittenAssessments } from '@/hooks';
import { WrittenAssessment } from '@/types/interview.types';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { motion } from 'framer-motion';
import {
  Search,
  ClipboardList,
  Clock,
  CheckCircle2,
  FileCheck,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';

type AssessmentStatus = 'pending' | 'in_progress' | 'submitted' | 'graded';

const STATUS_CONFIG: Record<
  AssessmentStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pending',
    className: 'bg-gray-100 text-gray-600 border-gray-200',
  },
  in_progress: {
    label: 'In Progress',
    className: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  submitted: {
    label: 'Submitted',
    className: 'bg-blue-100 text-blue-700 border-blue-200',
  },
  graded: {
    label: 'Graded',
    className: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
};

function StatusBadge({ status }: { status: string }) {
  const config =
    STATUS_CONFIG[status as AssessmentStatus] ?? STATUS_CONFIG.pending;
  return (
    <Badge variant="outline" className={config.className}>
      {config.label}
    </Badge>
  );
}

function isOverdue(dueDate: string | null | undefined): boolean {
  if (!dueDate) return false;
  return new Date(dueDate) < new Date();
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function DifficultyBadge({ difficulty }: { difficulty?: string }) {
  if (!difficulty) return null;
  const color =
    difficulty === 'hard'
      ? 'border-red-200 text-red-600'
      : difficulty === 'medium'
      ? 'border-amber-200 text-amber-600'
      : 'border-emerald-200 text-emerald-600';
  return (
    <Badge variant="outline" className={`text-xs ${color}`}>
      {difficulty}
    </Badge>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
          <TableCell><Skeleton className="h-4 w-10" /></TableCell>
          <TableCell><Skeleton className="h-4 w-8" /></TableCell>
          <TableCell><Skeleton className="h-8 w-20 rounded" /></TableCell>
        </TableRow>
      ))}
    </>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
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
        </div>
      </CardContent>
    </Card>
  );
}

export default function AssessmentsPage() {
  const { data: _assRaw, isLoading } = useWrittenAssessments();
  const assessments = ((_assRaw as any)?.results ?? _assRaw ?? []) as WrittenAssessment[];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedAssessment, setSelectedAssessment] =
    useState<WrittenAssessment | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const stats = useMemo(() => {
    return {
      total: assessments.length,
      pending: assessments.filter((a) => a.status === 'pending').length,
      submitted: assessments.filter((a) => a.status === 'submitted').length,
      graded: assessments.filter((a) => a.status === 'graded').length,
    };
  }, [assessments]);

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      const matchesStatus =
        statusFilter === 'all' || a.status === statusFilter;
      const matchesSearch =
        !search ||
        a.process_id?.toLowerCase().includes(search.toLowerCase()) ||
        a.id?.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [assessments, search, statusFilter]);

  function openSheet(assessment: WrittenAssessment) {
    setSelectedAssessment(assessment);
    setSheetOpen(true);
  }

  const sa = selectedAssessment;

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="font-['Syne'] text-3xl font-bold text-gray-900">
          Assessments
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage and review written assessments
        </p>
      </motion.div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total"
          value={stats.total}
          icon={ClipboardList}
          color="bg-blue-50 text-blue-600"
        />
        <StatCard
          title="Pending"
          value={stats.pending}
          icon={Clock}
          color="bg-amber-50 text-amber-600"
        />
        <StatCard
          title="Submitted"
          value={stats.submitted}
          icon={FileCheck}
          color="bg-blue-50 text-blue-700"
        />
        <StatCard
          title="Graded"
          value={stats.graded}
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-600"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search by process or assessment ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="graded">Graded</SelectItem>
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
                  <TableHead className="min-w-[180px]">Assessment ID</TableHead>
                  <TableHead className="min-w-[140px]">Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="text-right">Questions</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <SkeletonRows />
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="flex flex-col items-center justify-center py-16 text-center">
                        <div className="rounded-full bg-gray-100 p-5 mb-3">
                          <ClipboardList className="h-10 w-10 text-gray-400" />
                        </div>
                        <h3 className="text-base font-semibold text-gray-700">
                          No assessments found
                        </h3>
                        <p className="text-sm text-gray-400 mt-1">
                          Adjust filters to find assessments.
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((assessment) => {
                    const overdue =
                      assessment.status !== 'graded' &&
                      assessment.status !== 'submitted' &&
                      isOverdue(assessment.due_date);
                    return (
                      <TableRow
                        key={assessment.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <TableCell>
                          <div>
                            <p className="text-sm font-mono text-gray-800 truncate max-w-[160px]">
                              {assessment.id}
                            </p>
                            <p className="text-xs text-gray-400">
                              Process: {assessment.process_id?.slice(0, 8)}…
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {overdue && (
                              <AlertTriangle className="h-3.5 w-3.5 text-red-500 shrink-0" />
                            )}
                            <span
                              className={`text-sm ${
                                overdue ? 'text-red-600 font-medium' : 'text-gray-700'
                              }`}
                            >
                              {formatDate(assessment.due_date)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={assessment.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          {assessment.status === 'graded' && assessment.score != null ? (
                            <span className="text-sm font-semibold text-emerald-600">
                              {assessment.score.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-gray-400 text-sm">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="text-sm text-gray-700">
                            {assessment.questions?.length ?? 0}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openSheet(assessment)}
                            className="gap-1"
                          >
                            Review
                            <ChevronRight className="h-3.5 w-3.5" />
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

      {/* Review Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="w-full sm:max-w-2xl flex flex-col">
          <SheetHeader>
            <SheetTitle className="font-['Syne'] text-xl">
              Assessment Review
            </SheetTitle>
          </SheetHeader>

          {sa && (
            <ScrollArea className="flex-1 mt-4 pr-2">
              <div className="space-y-5">
                {/* Header info */}
                <div className="flex items-center justify-between">
                  <StatusBadge status={sa.status} />
                  {sa.status === 'graded' && sa.score != null && (
                    <div className="text-right">
                      <p className="text-xs text-gray-400 mb-0.5">Score</p>
                      <span className="text-2xl font-bold text-emerald-600">
                        {sa.score.toFixed(1)}
                        <span className="text-sm font-normal text-gray-400">
                          {' '}
                          / 10
                        </span>
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-0.5">
                      Due Date
                    </p>
                    <p className="font-medium text-gray-800">
                      {formatDate(sa.due_date)}
                    </p>
                  </div>
                  {sa.submitted_at && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-gray-400 uppercase tracking-wide mb-0.5">
                        Submitted
                      </p>
                      <p className="font-medium text-gray-800">
                        {formatDate(sa.submitted_at)}
                      </p>
                    </div>
                  )}
                </div>

                {sa.status === 'graded' && sa.score != null && (
                  <div>
                    <div className="flex justify-between mb-1.5">
                      <span className="text-sm text-gray-600 font-medium">
                        Score Progress
                      </span>
                      <span className="text-sm font-semibold text-emerald-600">
                        {((sa.score / 10) * 100).toFixed(0)}%
                      </span>
                    </div>
                    <Progress
                      value={(sa.score / 10) * 100}
                      className="h-2.5"
                    />
                  </div>
                )}

                <Separator />

                {/* Questions & Answers */}
                <div>
                  <h4 className="font-semibold text-gray-800 mb-3">
                    Questions
                    {sa.questions?.length ? ` (${sa.questions.length})` : ''}
                  </h4>

                  {(!sa.questions || sa.questions.length === 0) ? (
                    <p className="text-sm text-gray-400 italic">
                      No questions available.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {sa.questions.map((q: any, idx: number) => {
                        const answer = sa.answers?.[idx];
                        const isSubmitted =
                          sa.status === 'submitted' || sa.status === 'graded';

                        return (
                          <div
                            key={idx}
                            className="border rounded-lg overflow-hidden"
                          >
                            {/* Question */}
                            <div className="p-3 bg-gray-50">
                              <div className="flex items-center gap-2 mb-1.5">
                                <span className="text-xs text-gray-400 font-mono font-medium">
                                  Q{idx + 1}
                                </span>
                                {q.category && (
                                  <Badge variant="outline" className="text-xs">
                                    {q.category}
                                  </Badge>
                                )}
                                <DifficultyBadge difficulty={q.difficulty} />
                              </div>
                              <p className="text-sm text-gray-700 leading-relaxed">
                                {q.text ?? q.question}
                              </p>
                            </div>

                            {/* Answer (if submitted) */}
                            {isSubmitted && (
                              <div className="p-3 border-t bg-white">
                                <div className="flex items-center justify-between mb-1.5">
                                  <span className="text-xs text-gray-400 uppercase tracking-wide font-medium">
                                    Answer
                                  </span>
                                  {answer?.ai_score != null && (
                                    <Badge
                                      variant="outline"
                                      className="text-xs bg-blue-50 text-blue-700 border-blue-200"
                                    >
                                      AI: {answer.ai_score.toFixed(1)}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-gray-600 leading-relaxed">
                                  {answer?.answer_text ?? (
                                    <span className="italic text-gray-400">
                                      No answer provided
                                    </span>
                                  )}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </ScrollArea>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
