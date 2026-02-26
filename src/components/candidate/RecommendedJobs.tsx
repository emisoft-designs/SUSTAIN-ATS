import * as React from "react"
import {
  IconMapPin,
  IconBriefcase,
  IconClock,
  IconBookmark,
} from "@tabler/icons-react"
import { Badge } from "../ui/badge"
import { Button } from "../ui/button"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card"

interface Job {
  id: string
  title: string
  company: string
  location: string
  type: string
  salary: string
  postedDate: string
  matchScore: number
  saved: boolean
}

export function RecommendedJobs({ jobs }: { jobs: Job[] }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Recommended for You</CardTitle>
            <CardDescription className="mt-1">Based on your profile and preferences</CardDescription>
          </div>
          <Button variant="outline" size="sm">View All</Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="border rounded-lg p-4 hover:border-sustain-primary/50 hover:shadow-md transition-all group"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-semibold">{job.title}</h4>
                    <Badge variant="secondary" className="text-xs">
                      {job.matchScore}% Match
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{job.company}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <IconMapPin className="w-3 h-3" />
                      {job.location}
                    </span>
                    <span className="flex items-center gap-1">
                      <IconBriefcase className="w-3 h-3" />
                      {job.type}
                    </span>
                    <span className="font-medium text-foreground">{job.salary}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">Posted {job.postedDate}</p>
                </div>
                <div className="flex flex-col gap-2">
                  <Button 
                    size="sm" 
                    variant={job.saved ? "secondary" : "ghost"}
                    onClick={() => toast.success(job.saved ? `Removed ${job.title} from bookmarks` : `Saved ${job.title} to bookmarks`)}
                  >
                    <IconBookmark className={`w-4 h-4 ${job.saved ? "fill-current" : ""}`} />
                  </Button>
                </div>
              </div>
              <div className="flex gap-2 mt-3 pt-3 border-t">
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => toast.info(`Viewing details for ${job.title}`)}
                >
                  View Details
                </Button>
                <Button 
                  size="sm" 
                  className="flex-1 bg-sustain-primary hover:bg-sustain-primary/90"
                  onClick={() => toast.success(`Applied to ${job.title}!`)}
                >
                  Quick Apply
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
