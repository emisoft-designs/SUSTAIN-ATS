import * as React from "react"
import {
  IconCalendar,
  IconPhone,
  IconVideo,
  IconChartBar,
  IconClock,
  IconUserCircle,
  IconChecklist,
  IconExternalLink,
} from "@tabler/icons-react"
import { Badge } from "../ui/badge"
import { Button } from "../ui/button"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../ui/card"

interface Interview {
  id: string
  jobTitle: string
  company: string
  date: string
  time: string
  type: "phone" | "video" | "in-person" | "ai"
  interviewer?: string
  location?: string
  meetingLink?: string
  duration: number
}

export function InterviewSchedule({ interviews }: { interviews: Interview[] }) {
  const getInterviewTypeIcon = (type: Interview["type"]) => {
    switch (type) {
      case "phone": return <IconPhone className="w-4 h-4" />
      case "video": return <IconVideo className="w-4 h-4" />
      case "ai": return <IconChartBar className="w-4 h-4" />
      default: return <IconCalendar className="w-4 h-4" />
    }
  }

  const getTimeUntil = (date: string, time: string) => {
    const interviewDate = new Date(`${date}T${time}`)
    const now = new Date()
    const diff = interviewDate.getTime() - now.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))

    if (days > 0) return `In ${days} days`
    if (hours > 0) return `In ${hours} hours`
    return "Soon"
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconCalendar className="w-5 h-5" />
          Upcoming Interviews
        </CardTitle>
        <CardDescription>Your scheduled interviews</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {interviews.map((interview) => (
            <div
              key={interview.id}
              className="border rounded-lg p-4 space-y-3 hover:border-sustain-primary/50 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-semibold">{interview.jobTitle}</h4>
                  <p className="text-sm text-muted-foreground">{interview.company}</p>
                </div>
                <Badge variant="outline" className="capitalize">
                  {getInterviewTypeIcon(interview.type)}
                  <span className="ml-1">{interview.type}</span>
                </Badge>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <IconCalendar className="w-4 h-4" />
                  {new Date(interview.date).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <IconClock className="w-4 h-4" />
                  {interview.time} • {interview.duration} min
                </div>
                {interview.interviewer && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <IconUserCircle className="w-4 h-4" />
                    {interview.interviewer}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <span className="text-xs font-medium text-sustain-primary">
                  {getTimeUntil(interview.date, interview.time)}
                </span>
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => toast.info(`Opening preparation guide for ${interview.jobTitle}`)}
                  >
                    <IconChecklist className="w-4 h-4 mr-2" />
                    Prepare
                  </Button>
                  {interview.meetingLink && (
                    <Button 
                      size="sm" 
                      className="bg-sustain-primary hover:bg-sustain-primary/90"
                      onClick={() => toast.success(`Joining meeting for ${interview.company}`)}
                    >
                      <IconExternalLink className="w-4 h-4 mr-2" />
                      Join
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
      <CardFooter>
        <Button variant="outline" className="w-full">
          View Calendar
        </Button>
      </CardFooter>
    </Card>
  )
}
