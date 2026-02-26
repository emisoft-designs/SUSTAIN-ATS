import * as React from "react"
import {
  IconBuilding,
  IconMapPin,
  IconClock,
  IconMessage,
  IconFilter,
} from "@tabler/icons-react"
import { Badge } from "../ui/badge"
import { Button } from "../ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../ui/card"
import { ScrollArea } from "../ui/scroll-area"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu"
import { toast } from "sonner"

interface Application {
  id: string
  jobTitle: string
  company: string
  location: string
  appliedDate: string
  status: "applied" | "screening" | "interview" | "offer" | "rejected"
  stage: string
  salary?: string
  type: "full-time" | "part-time" | "contract"
}

export function ApplicationTimeline({ applications }: { applications: Application[] }) {
  const getStatusColor = (status: Application["status"]) => {
    switch (status) {
      case "applied": return "bg-blue-500"
      case "screening": return "bg-amber-500"
      case "interview": return "bg-green-500"
      case "offer": return "bg-purple-500"
      case "rejected": return "bg-red-500"
      default: return "bg-gray-500"
    }
  }

  const getStatusBadgeVariant = (status: Application["status"]) => {
    switch (status) {
      case "interview": return "default"
      case "offer": return "secondary"
      case "rejected": return "destructive"
      default: return "outline"
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>My Applications</CardTitle>
            <CardDescription className="mt-1">
              Track your application progress
            </CardDescription>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <IconFilter className="w-4 h-4 mr-2" />
                Filter
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Filter by Status</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => toast.info("Filtering by Applied")}>Applied</DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast.info("Filtering by Screening")}>Screening</DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast.info("Filtering by Interview")}>Interview</DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast.info("Filtering by Offer")}>Offer</DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast.info("Filtering by Rejected")}>Rejected</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4">
            {applications.map((application) => (
              <div
                key={application.id}
                className="group relative border rounded-lg p-4 hover:border-sustain-primary/50 hover:shadow-md transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className={`w-2 h-2 rounded-full ${getStatusColor(application.status)} mt-2`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-base">{application.jobTitle}</h4>
                        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                          <IconBuilding className="w-4 h-4" />
                          {application.company}
                        </div>
                      </div>
                      <Badge variant={getStatusBadgeVariant(application.status)}>
                        {application.stage}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <IconMapPin className="w-4 h-4" />
                        {application.location}
                      </div>
                      <div className="flex items-center gap-1">
                        <IconClock className="w-4 h-4" />
                        Applied {new Date(application.appliedDate).toLocaleDateString()}
                      </div>
                      {application.salary && (
                        <div className="font-medium text-foreground">
                          {application.salary}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-3">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => toast.info(`Viewing details for ${application.jobTitle}`)}
                      >
                        View Details
                      </Button>
                      <Button 
                        size="sm" 
                        variant="ghost"
                        onClick={() => toast.info(`Opening chat with ${application.company}`)}
                      >
                        <IconMessage className="w-4 h-4 mr-2" />
                        Message
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
      <CardFooter>
        <Button variant="outline" className="w-full">
          View All Applications
        </Button>
      </CardFooter>
    </Card>
  )
}
