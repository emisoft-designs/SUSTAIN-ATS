import * as React from "react"
import {
  IconBriefcase,
  IconClock,
  IconCalendar,
  IconStar,
  IconTrendingUp,
} from "@tabler/icons-react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../ui/card"

export function ApplicationStatusCards() {
  const stats = [
    {
      label: "Total Applications",
      value: "12",
      change: "+3 this week",
      trend: "up",
      icon: IconBriefcase,
      color: "text-blue-600",
      bgColor: "bg-blue-50 dark:bg-blue-950",
    },
    {
      label: "In Review",
      value: "5",
      change: "2 screening",
      trend: "neutral",
      icon: IconClock,
      color: "text-amber-600",
      bgColor: "bg-amber-50 dark:bg-amber-950",
    },
    {
      label: "Interviews",
      value: "2",
      change: "This week",
      trend: "up",
      icon: IconCalendar,
      color: "text-green-600",
      bgColor: "bg-green-50 dark:bg-green-950",
    },
    {
      label: "Offers",
      value: "1",
      change: "Pending decision",
      trend: "up",
      icon: IconStar,
      color: "text-purple-600",
      bgColor: "bg-purple-50 dark:bg-purple-950",
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, index) => (
        <Card key={index} className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {stat.label}
            </CardTitle>
            <div className={`p-2 rounded-lg ${stat.bgColor}`}>
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stat.value}</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              {stat.trend === "up" && <IconTrendingUp className="w-3 h-3 text-green-600" />}
              {stat.change}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
