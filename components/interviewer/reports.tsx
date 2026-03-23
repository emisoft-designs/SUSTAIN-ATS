'use client';

import { useMemo } from 'react';
import { useInterviewProcesses, useLiveInterviews, useWrittenAssessments } from '@/hooks';
import type { InterviewProcess, LiveInterview, WrittenAssessment } from '@/types/interview.types';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { motion } from 'framer-motion';
import {
  Download,
  Layers,
  TrendingUp,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';

const CHART_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
];

const STATUS_COLORS: Record<string, string> = {
  scheduled: '#3b82f6',
  in_progress: '#f59e0b',
  completed: '#10b981',
  cancelled: '#ef4444',
  rescheduled: '#8b5cf6',
};

function getWeekLabel(date: Date): string {
  const start = new Date(date);
  start.setDate(start.getDate() - start.getDay());
  return start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function avg(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  color,
}: {
  title: string;
  value: string | number;
  sub?: string;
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
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function ChartSkeleton() {
  return <Skeleton className="h-52 w-full rounded-lg" />;
}

export default function ReportsPage() {
  const { data: _procRaw, isLoading: procLoading } = useInterviewProcesses();
  const { data: _liRaw, isLoading: liLoading } = useLiveInterviews();
  const { data: _assRaw, isLoading: assLoading } = useWrittenAssessments();
  const processes = ((_procRaw as any)?.results ?? _procRaw ?? []) as InterviewProcess[];
  const liveInterviews = ((_liRaw as any)?.results ?? _liRaw ?? []) as LiveInterview[];
  const assessments = ((_assRaw as any)?.results ?? _assRaw ?? []) as WrittenAssessment[];

  const isLoading = procLoading || liLoading || assLoading;

  // Stat cards
  const stats = useMemo(() => {
    const total = processes.length;
    const completed = processes.filter((p) => p.status === 'completed').length;
    const completionRate = total ? Math.round((completed / total) * 100) : 0;

    // Avg duration: difference between created_at and updated_at in days (if available)
    const durations = processes
      .filter((p) => p.created_at && p.updated_at && p.status === 'completed')
      .map((p) => {
        const diff =
          new Date(p.updated_at).getTime() - new Date(p.created_at).getTime();
        return diff / (1000 * 60 * 60 * 24);
      });
    const avgDuration = durations.length ? avg(durations) : null;

    // Pass rate: processes with final_score >= 6
    const scored = liveInterviews.filter(
      (l) => l.final_score != null
    );
    const passed = scored.filter((l) => (l.final_score as number) >= 6).length;
    const passRate = scored.length
      ? Math.round((passed / scored.length) * 100)
      : 0;

    return { total, completionRate, avgDuration, passRate };
  }, [processes, liveInterviews]);

  // Area chart: last 8 weeks activity
  const areaData = useMemo(() => {
    const now = new Date();
    const weeks: { weekStart: Date; label: string }[] = [];
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i * 7);
      weeks.push({ weekStart: d, label: getWeekLabel(d) });
    }

    return weeks.map(({ weekStart, label }) => {
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      const scheduled = processes.filter((p) => {
        if (!p.created_at) return false;
        const d = new Date(p.created_at);
        return d >= weekStart && d < weekEnd;
      }).length;

      const completed = processes.filter((p) => {
        if (!p.updated_at || p.status !== 'completed') return false;
        const d = new Date(p.updated_at);
        return d >= weekStart && d < weekEnd;
      }).length;

      return { week: label, Scheduled: scheduled, Completed: completed };
    });
  }, [processes]);

  // Pie chart: status distribution
  const pieData = useMemo(() => {
    const counts: Record<string, number> = {};
    processes.forEach((p) => {
      const s = p.status ?? 'unknown';
      counts[s] = (counts[s] ?? 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [processes]);

  // Score distribution BarChart
  const scoreDistData = useMemo(() => {
    const buckets = [
      { range: '0-2', min: 0, max: 2, count: 0 },
      { range: '2-4', min: 2, max: 4, count: 0 },
      { range: '4-6', min: 4, max: 6, count: 0 },
      { range: '6-8', min: 6, max: 8, count: 0 },
      { range: '8-10', min: 8, max: 10, count: 0 },
    ];

    liveInterviews.forEach((li) => {
      const score = li.final_score;
      if (score == null) return;
      for (const bucket of buckets) {
        if (score >= bucket.min && score <= bucket.max) {
          bucket.count++;
          break;
        }
      }
    });

    return buckets;
  }, [liveInterviews]);

  // Stage breakdown BarChart
  const stageData = useMemo(() => {
    const counts: Record<string, number> = {};
    processes.forEach((p) => {
      const s = p.stage ?? 'unknown';
      counts[s] = (counts[s] ?? 0) + 1;
    });
    return Object.entries(counts)
      .map(([stage, count]) => ({ stage: stage.replace('_', ' '), count }))
      .sort((a, b) => b.count - a.count);
  }, [processes]);

  // Stage conversion rates table
  const stageConversionData = useMemo(() => {
    const stageMap: Record<
      string,
      { count: number; scores: number[]; passCount: number }
    > = {};

    processes.forEach((p) => {
      const stage = p.stage ?? 'unknown';
      if (!stageMap[stage]) {
        stageMap[stage] = { count: 0, scores: [], passCount: 0 };
      }
      stageMap[stage].count++;

      // Cross-reference live interview score
      const li = liveInterviews.find((l) => l.process_id === p.id);
      if (li?.final_score != null) {
        stageMap[stage].scores.push(li.final_score);
        if (li.final_score >= 6) stageMap[stage].passCount++;
      }
    });

    return Object.entries(stageMap)
      .map(([stage, data]) => ({
        stage,
        count: data.count,
        avgScore: data.scores.length ? avg(data.scores) : null,
        passCount: data.passCount,
        conversionRate: data.count
          ? Math.round((data.passCount / data.count) * 100)
          : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [processes, liveInterviews]);

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h1 className="font-['Syne'] text-3xl font-bold text-gray-900">
            Reports
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Comprehensive analytics and performance summaries
          </p>
        </div>
        <Button
          className="gradient-brand gap-2 self-start sm:self-auto"
          onClick={() => toast.info('Export feature coming soon')}
        >
          <Download className="h-4 w-4" />
          Export
        </Button>
      </motion.div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Processes"
          value={isLoading ? '—' : stats.total}
          icon={Layers}
          color="bg-blue-50 text-blue-600"
        />
        <StatCard
          title="Completion Rate"
          value={isLoading ? '—' : `${stats.completionRate}%`}
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-600"
          sub="of all processes"
        />
        <StatCard
          title="Avg Duration"
          value={
            isLoading
              ? '—'
              : stats.avgDuration != null
              ? `${stats.avgDuration.toFixed(1)}d`
              : '—'
          }
          icon={Clock}
          color="bg-amber-50 text-amber-600"
          sub="days to complete"
        />
        <StatCard
          title="Pass Rate"
          value={isLoading ? '—' : `${stats.passRate}%`}
          icon={TrendingUp}
          color="bg-violet-50 text-violet-600"
          sub="score ≥ 6"
        />
      </div>

      {/* Charts 2x2 Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Area Chart: Interview Activity */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-800">
              Interview Activity (Last 8 Weeks)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={210}>
                <AreaChart
                  data={areaData}
                  margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="gradScheduled" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Area
                    type="monotone"
                    dataKey="Scheduled"
                    stroke="#3b82f6"
                    fill="url(#gradScheduled)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="Completed"
                    stroke="#10b981"
                    fill="url(#gradCompleted)"
                    strokeWidth={2}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Pie Chart: Status Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-800">
              Status Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <ChartSkeleton />
            ) : pieData.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
                No data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={210}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(0)}%`
                    }
                    labelLine={false}
                  >
                    {pieData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={
                          STATUS_COLORS[entry.name] ??
                          CHART_COLORS[index % CHART_COLORS.length]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(val: number) => [val, 'Processes']}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Bar Chart: Score Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-800">
              Final Score Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={210}>
                <BarChart
                  data={scoreDistData}
                  margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                >
                  <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(val: number) => [val, 'Candidates']}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={40}>
                    {scoreDistData.map((_, index) => (
                      <Cell
                        key={index}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Bar Chart: Stage Breakdown */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-800">
              Stage Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <ChartSkeleton />
            ) : stageData.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
                No data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={210}>
                <BarChart
                  data={stageData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                >
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    tick={{ fontSize: 11 }}
                    width={90}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(val: number) => [val, 'Processes']}
                  />
                  <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Separator />

      {/* Stage Conversion Rates Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-gray-800">
            Stage Conversion Rates
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="min-w-[160px]">Stage</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Avg Score</TableHead>
                  <TableHead className="text-right">Passed</TableHead>
                  <TableHead className="min-w-[180px]">Conversion Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <>
                    {Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-4 w-10 ml-auto" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
                        <TableCell><Skeleton className="h-3 w-32" /></TableCell>
                      </TableRow>
                    ))}
                  </>
                ) : stageConversionData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <div className="py-10 text-center text-gray-400 text-sm">
                        No stage data available
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  stageConversionData.map((row) => (
                    <TableRow key={row.stage} className="hover:bg-gray-50/50 transition-colors">
                      <TableCell>
                        <Badge variant="secondary" className="capitalize">
                          {row.stage}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="text-sm font-medium text-gray-700">
                          {row.count}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        {row.avgScore != null ? (
                          <span
                            className={`text-sm font-semibold ${
                              row.avgScore >= 7
                                ? 'text-emerald-600'
                                : row.avgScore >= 5
                                ? 'text-amber-600'
                                : 'text-red-600'
                            }`}
                          >
                            {row.avgScore.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="text-sm text-gray-700">
                          {row.passCount}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Progress
                            value={row.conversionRate}
                            className="h-2 flex-1 max-w-[120px]"
                          />
                          <span
                            className={`text-sm font-semibold min-w-[36px] ${
                              row.conversionRate >= 60
                                ? 'text-emerald-600'
                                : row.conversionRate >= 40
                                ? 'text-amber-600'
                                : 'text-red-600'
                            }`}
                          >
                            {row.conversionRate}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
