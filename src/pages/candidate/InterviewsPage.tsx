import * as React from "react"
import { motion } from "motion/react"
import { InterviewSchedule } from "../../components/candidate/InterviewSchedule"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"
import { IconCalendar, IconHistory } from "@tabler/icons-react"
import { Badge } from "../../components/ui/badge"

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

const pastInterviews = [
  {
    id: "3",
    jobTitle: "Backend Developer",
    company: "Deutsche Solutions",
    date: "2024-01-15",
    time: "11:00",
    type: "video" as const,
    interviewer: "Hans Schmidt",
    duration: 45,
  },
]

export default function InterviewsPage() {
  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">Interviews</h2>
        <p className="text-muted-foreground">
          View and prepare for your upcoming and past interviews.
        </p>
      </div>

      <Tabs defaultValue="upcoming" className="w-full">
        <TabsList className="grid w-full grid-cols-2 lg:w-[300px]">
          <TabsTrigger value="upcoming" className="flex items-center gap-2">
            <IconCalendar className="w-4 h-4" />
            Upcoming
          </TabsTrigger>
          <TabsTrigger value="past" className="flex items-center gap-2">
            <IconHistory className="w-4 h-4" />
            Past
          </TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming" className="mt-6">
          <InterviewSchedule interviews={mockInterviews} />
        </TabsContent>
        <TabsContent value="past" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Past Interviews</CardTitle>
              <CardDescription>History of your completed interviews</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pastInterviews.map((interview) => (
                  <div key={interview.id} className="flex items-center justify-between p-4 border rounded-lg opacity-70">
                    <div>
                      <h4 className="font-semibold">{interview.jobTitle}</h4>
                      <p className="text-sm text-muted-foreground">{interview.company} • {new Date(interview.date).toLocaleDateString()}</p>
                    </div>
                    <Badge variant="outline">Completed</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </motion.div>
  )
}
