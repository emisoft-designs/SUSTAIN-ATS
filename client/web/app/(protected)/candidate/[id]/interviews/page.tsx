// client/app/(protected)/candidate/[id]/interviews/page.tsx

'use client'

import { motion } from 'framer-motion'
import { InterviewSchedule } from '@/components/candidate/interview-schedule'
import { useLiveInterviews } from '@/hooks'

export default function CandidateInterviewsPage() {
  const { data, isLoading } = useLiveInterviews()
  const interviews = data?.results ?? []

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>My Interviews</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {isLoading ? 'Loading...' : `${interviews.length} interview${interviews.length !== 1 ? 's' : ''} scheduled`}
        </p>
      </motion.div>

      <InterviewSchedule interviews={interviews} />
    </main>
  )
}
