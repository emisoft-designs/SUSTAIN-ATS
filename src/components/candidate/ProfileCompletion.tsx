import * as React from "react"
import { IconCheck, IconAlertCircle } from "@tabler/icons-react"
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
import { Progress } from "../ui/progress"

interface ProfileCompletionProps {
  completion: number
}

export function ProfileCompletion({ completion }: ProfileCompletionProps) {
  const missingItems = [
    { label: "Upload CV", completed: true },
    { label: "Add Work Experience", completed: true },
    { label: "Add Skills", completed: true },
    { label: "Upload Certificates", completed: false },
    { label: "Add Portfolio Projects", completed: false },
  ]

  if (completion === 100) return null

  return (
    <Card className="border-sustain-primary/20 bg-gradient-to-r from-sustain-primary/5 to-sustain-secondary/5">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">Complete Your Profile</CardTitle>
            <CardDescription className="mt-1">
              {completion}% complete • Stand out to recruiters
            </CardDescription>
          </div>
          <Badge variant="outline" className="bg-white">
            {100 - completion}% remaining
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <Progress value={completion} className="h-2 mb-4" />
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {missingItems.map((item, index) => (
            <div
              key={index}
              className={`flex items-center gap-2 text-sm ${
                item.completed ? "text-muted-foreground line-through" : "text-foreground"
              }`}
            >
              {item.completed ? (
                <IconCheck className="w-4 h-4 text-green-600" />
              ) : (
                <IconAlertCircle className="w-4 h-4 text-amber-600" />
              )}
              {item.label}
            </div>
          ))}
        </div>
      </CardContent>
      <CardFooter>
        <Button 
          size="sm" 
          className="bg-sustain-primary hover:bg-sustain-primary/90"
          onClick={() => toast.info("Redirecting to profile completion...")}
        >
          Complete Now
        </Button>
      </CardFooter>
    </Card>
  )
}
