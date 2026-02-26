import * as React from "react"
import { motion } from "motion/react"
import { ApplicationTimeline } from "../../components/candidate/ApplicationTimeline"
import { ApplicationStatusCards } from "../../components/candidate/ApplicationStatusCards"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"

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
  {
    id: "4",
    jobTitle: "Frontend Engineer",
    company: "WebFlow Inc",
    location: "Remote",
    appliedDate: "2024-01-25",
    status: "rejected" as const,
    stage: "Technical Test",
    salary: "$120,000 - $150,000",
    type: "full-time" as const,
  },
]

export default function ApplicationsPage() {
  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">My Applications</h2>
        <p className="text-muted-foreground">
          Manage and track all your job applications in one place.
        </p>
      </div>

      <ApplicationStatusCards />

      <Tabs defaultValue="all" className="w-full">
        <TabsList className="grid w-full grid-cols-4 lg:w-[400px]">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="interviews">Interviews</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-6">
          <ApplicationTimeline applications={mockApplications} />
        </TabsContent>
        <TabsContent value="active" className="mt-6">
          <ApplicationTimeline 
            applications={mockApplications.filter(a => a.status !== 'rejected')} 
          />
        </TabsContent>
        <TabsContent value="interviews" className="mt-6">
          <ApplicationTimeline 
            applications={mockApplications.filter(a => a.status === 'interview')} 
          />
        </TabsContent>
        <TabsContent value="archived" className="mt-6">
          <ApplicationTimeline 
            applications={mockApplications.filter(a => a.status === 'rejected')} 
          />
        </TabsContent>
      </Tabs>
    </motion.div>
  )
}
