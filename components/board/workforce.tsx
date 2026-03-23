'use client'

import { motion } from 'framer-motion'
import { useWorkforceInsights } from '@/hooks'
import {
  BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SectionSpinner } from '@/components/ui/spinner'
import { Users, Building2, MapPin, Layers } from 'lucide-react'

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } } }

export default function BoardWorkforcePage() {
  const { data, isLoading } = useWorkforceInsights()

  // WorkforceReport has Record<string, number> — convert to chart-friendly arrays
  const deptData = Object.entries(data?.by_department ?? {}).map(([department, count]) => ({ department, count }))
  const locationData = Object.entries(data?.by_location ?? {}).map(([location, count]) => ({ location, count }))
  const levelData = Object.entries(data?.by_level ?? {}).map(([level, count]) => ({ level, count }))
  const levelMax = Math.max(...levelData.map((l) => l.count), 1)

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold">Workforce Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">Headcount and distribution by department, location, and level</p>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Headcount', value: isLoading ? '—' : (data?.total_employees ?? 0).toLocaleString(), icon: Users,     color: 'text-blue-600',   bg: 'bg-blue-50'   },
          { label: 'Departments',     value: isLoading ? '—' : deptData.length,                               icon: Building2, color: 'text-violet-600', bg: 'bg-violet-50' },
          { label: 'Locations',       value: isLoading ? '—' : locationData.length,                           icon: MapPin,    color: 'text-amber-600',  bg: 'bg-amber-50'  },
          { label: 'Levels',          value: isLoading ? '—' : levelData.length,                              icon: Layers,    color: 'text-emerald-600',bg: 'bg-emerald-50'},
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <motion.div key={label} variants={item}>
            <Card className="border-border/60">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
                    {isLoading ? <div className="h-8 w-20 rounded bg-muted animate-pulse" /> : <p className="text-3xl font-bold">{value}</p>}
                  </div>
                  <div className={`p-2.5 rounded-xl ${bg}`}><Icon className={`w-5 h-5 ${color}`} /></div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Headcount by Department</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <SectionSpinner message="Loading…" /> : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart layout="vertical" data={deptData} margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="department" type="category" tick={{ fontSize: 10 }} width={90} />
                  <Tooltip />
                  <Bar dataKey="count" name="Headcount" fill="var(--primary)" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Headcount by Location</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <SectionSpinner message="Loading…" /> : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart layout="vertical" data={locationData} margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="location" type="category" tick={{ fontSize: 10 }} width={90} />
                  <Tooltip />
                  <Bar dataKey="count" name="Headcount" fill="#8b5cf6" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Headcount by Level</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? <SectionSpinner message="Loading…" /> : (
            <div className="space-y-3 pt-2">
              {levelData.map(({ level, count }) => {
                const pct = Math.round((count / levelMax) * 100)
                return (
                  <div key={level} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="capitalize text-muted-foreground">{level}</span>
                      <span className="font-semibold">{count.toLocaleString()}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-primary/70 transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
