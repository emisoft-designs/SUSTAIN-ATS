import * as React from "react"
import { motion } from "motion/react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Progress } from "../../components/ui/progress"
import { IconCheck, IconCircle, IconCircleCheck, IconLock } from "@tabler/icons-react"
import { Badge } from "../../components/ui/badge"

const stages = [
  {
    id: 1,
    title: "Profile Setup",
    description: "Complete your personal and professional details",
    status: "completed",
    tasks: [
      { name: "Basic Information", completed: true },
      { name: "Work Experience", completed: true },
      { name: "Skills & Expertise", completed: true },
    ],
  },
  {
    id: 2,
    title: "Application Phase",
    description: "Browse and apply for relevant job positions",
    status: "current",
    tasks: [
      { name: "Upload CV", completed: true },
      { name: "First Application", completed: true },
      { name: "Save 5 Jobs", completed: false },
    ],
  },
  {
    id: 3,
    title: "Interview Stage",
    description: "Attend interviews and showcase your skills",
    status: "upcoming",
    tasks: [
      { name: "HR Screening", completed: false },
      { name: "Technical Interview", completed: false },
      { name: "Final Round", completed: false },
    ],
  },
  {
    id: 4,
    title: "Offer & Onboarding",
    description: "Receive offers and start your new journey",
    status: "locked",
    tasks: [
      { name: "Offer Review", completed: false },
      { name: "Contract Signing", completed: false },
      { name: "Onboarding Docs", completed: false },
    ],
  },
]

export default function ProgressTrackerPage() {
  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">Progress Tracker</h2>
        <p className="text-muted-foreground">
          Track your overall journey from application to onboarding.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8">
        {stages.map((stage, index) => (
          <div key={stage.id} className="relative">
            {index !== stages.length - 1 && (
              <div className="absolute left-6 top-14 bottom-0 w-0.5 bg-muted -mb-8" />
            )}
            <div className="flex gap-6">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 z-10 ${
                stage.status === 'completed' ? 'bg-green-100 text-green-600 dark:bg-green-900/30' :
                stage.status === 'current' ? 'bg-sustain-primary text-white' :
                'bg-muted text-muted-foreground'
              }`}>
                {stage.status === 'completed' ? <IconCircleCheck className="w-6 h-6" /> :
                 stage.status === 'locked' ? <IconLock className="w-5 h-5" /> :
                 <span className="font-bold">{stage.id}</span>}
              </div>
              
              <Card className={`flex-1 ${stage.status === 'locked' ? 'opacity-60' : ''}`}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>{stage.title}</CardTitle>
                      <CardDescription>{stage.description}</CardDescription>
                    </div>
                    {stage.status === 'current' && (
                      <Badge className="bg-sustain-primary">In Progress</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {stage.tasks.map((task, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm">
                        {task.completed ? (
                          <IconCheck className="w-4 h-4 text-green-600" />
                        ) : (
                          <IconCircle className="w-4 h-4 text-muted-foreground" />
                        )}
                        <span className={task.completed ? 'text-muted-foreground' : ''}>{task.name}</span>
                      </div>
                    ))}
                  </div>
                  {stage.status === 'current' && (
                    <div className="mt-6">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span>Overall Stage Progress</span>
                        <span>66%</span>
                      </div>
                      <Progress value={66} className="h-1.5" />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  )
}
