import * as React from "react"
import { IconChecklist } from "@tabler/icons-react"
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

export function NextSteps() {
  const steps = [
    {
      title: "Complete AI Interview",
      description: "TechCorp GmbH - Due in 2 days",
      urgent: true,
      action: "Start Now",
    },
    {
      title: "Upload Certificates",
      description: "Complete your profile to 100%",
      urgent: false,
      action: "Upload",
    },
    {
      title: "Prepare for Interview",
      description: "Full Stack Developer - Feb 22",
      urgent: false,
      action: "View Tips",
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconChecklist className="w-5 h-5" />
          Next Steps
        </CardTitle>
        <CardDescription>Recommended actions</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {steps.map((step, index) => (
            <div
              key={index}
              className={`border rounded-lg p-3 ${
                step.urgent ? "border-amber-500/50 bg-amber-50 dark:bg-amber-950/20" : ""
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    {step.title}
                    {step.urgent && (
                      <Badge variant="destructive" className="text-xs">
                        Urgent
                      </Badge>
                    )}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1">{step.description}</p>
                </div>
                <Button 
                  size="sm" 
                  variant={step.urgent ? "default" : "outline"}
                  onClick={() => toast.info(`Starting action: ${step.title}`)}
                >
                  {step.action}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
