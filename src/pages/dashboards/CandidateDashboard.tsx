import * as React from "react"
import { motion } from "motion/react"
import { ProfileCompletion } from "../../components/candidate/ProfileCompletion"
import { ApplicationStatusCards } from "../../components/candidate/ApplicationStatusCards"
import { ApplicationTimeline } from "../../components/candidate/ApplicationTimeline"
import { InterviewSchedule } from "../../components/candidate/InterviewSchedule"
import { NextSteps } from "../../components/candidate/NextSteps"
import { RecommendedJobs } from "../../components/candidate/RecommendedJobs"

// ============================================================================
// MOCK DATA
// ============================================================================

const mockApplications = [
  {
    id: "1",
    jobTitle: "Senior Software Engineer",
    company: "TechCorp GmbH",
    location: "Berlin, Germany",
    appliedDate: "2024-02-10",
    status: "interview" as const,
    stage: "Technical Interview",
    salary: "€70,000 - €90,000",
    type: "full-time" as const,
  },
  {
    id: "2",
    jobTitle: "Full Stack Developer",
    company: "InnovateTech Ireland",
    location: "Dublin, Ireland",
    appliedDate: "2024-02-08",
    status: "screening" as const,
    stage: "HR Screening",
    salary: "€60,000 - €75,000",
    type: "full-time" as const,
  },
  {
    id: "3",
    jobTitle: "Backend Developer",
    company: "Deutsche Solutions",
    location: "Munich, Germany",
    appliedDate: "2024-02-05",
    status: "applied" as const,
    stage: "Application Submitted",
    salary: "€65,000 - €80,000",
    type: "full-time" as const,
  },
]

const mockInterviews = [
  {
    id: "1",
    jobTitle: "Senior Software Engineer",
    company: "TechCorp GmbH",
    date: "2024-02-20",
    time: "14:00",
    type: "video" as const,
    interviewer: "Sarah Mueller",
    meetingLink: "https://meet.google.com/abc-defg-hij",
    duration: 60,
  },
  {
    id: "2",
    jobTitle: "Full Stack Developer",
    company: "InnovateTech Ireland",
    date: "2024-02-22",
    time: "10:00",
    type: "phone" as const,
    interviewer: "Michael O'Brien",
    duration: 30,
  },
]

const mockRecommendedJobs = [
  {
    id: "1",
    title: "Python Developer",
    company: "AI Solutions GmbH",
    location: "Frankfurt, Germany",
    type: "Full-time",
    salary: "€65,000 - €85,000",
    postedDate: "2 days ago",
    matchScore: 92,
    saved: false,
  },
  {
    id: "2",
    title: "DevOps Engineer",
    company: "Cloud Systems Ireland",
    location: "Cork, Ireland",
    type: "Full-time",
    salary: "€55,000 - €70,000",
    postedDate: "3 days ago",
    matchScore: 88,
    saved: true,
  },
  {
    id: "3",
    title: "Software Architect",
    company: "Enterprise Tech",
    location: "Hamburg, Germany",
    type: "Full-time",
    salary: "€80,000 - €100,000",
    postedDate: "5 days ago",
    matchScore: 85,
    saved: false,
  },
]

const containerVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      staggerChildren: 0.1,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
}

export default function CandidateDashboard() {
  return (
    <motion.div
      className="space-y-6"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      {/* Welcome Section */}
      <motion.div variants={itemVariants} className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">Welcome back, John!</h2>
        <p className="text-muted-foreground">
          You have 2 interviews scheduled for this week.
        </p>
      </motion.div>

      {/* Profile Completion Tracker */}
      <motion.div variants={itemVariants}>
        <ProfileCompletion completion={75} />
      </motion.div>

      {/* Quick Stats */}
      <motion.div variants={itemVariants}>
        <ApplicationStatusCards />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column - Applications Timeline */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-6">
          <ApplicationTimeline applications={mockApplications} />
          <RecommendedJobs jobs={mockRecommendedJobs} />
        </motion.div>

        {/* Sidebar Column - Interviews & Actions */}
        <motion.div variants={itemVariants} className="space-y-6">
          <InterviewSchedule interviews={mockInterviews} />
          <NextSteps />
        </motion.div>
      </div>
    </motion.div>
  )
}
