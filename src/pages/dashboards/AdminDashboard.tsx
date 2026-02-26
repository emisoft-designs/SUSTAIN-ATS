import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { 
  IconUsers, 
  IconBriefcase, 
  IconFileText, 
  IconTrendingUp,
  IconArrowUpRight,
  IconArrowDownRight
} from "@tabler/icons-react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "../../components/ui/table";
import { Badge } from "../../components/ui/badge";

const AdminDashboard: React.FC = () => {
  const stats = [
    { title: "Total Users", value: "1,284", icon: IconUsers, trend: "+12%", trendUp: true },
    { title: "Active Jobs", value: "42", icon: IconBriefcase, trend: "+5%", trendUp: true },
    { title: "Applications", value: "856", icon: IconFileText, trend: "-2%", trendUp: false },
    { title: "Hired Rate", value: "18%", icon: IconTrendingUp, trend: "+3%", trendUp: true },
  ];

  const recentApplications = [
    { id: "1", name: "Alice Johnson", job: "Senior Frontend Engineer", date: "2 hours ago", status: "Screening" },
    { id: "2", name: "Bob Smith", job: "Product Manager", date: "5 hours ago", status: "Interview" },
    { id: "3", name: "Charlie Brown", job: "UX Designer", date: "Yesterday", status: "Applied" },
    { id: "4", name: "Diana Prince", job: "Backend Developer", date: "2 days ago", status: "Offer" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's what's happening today.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className={`text-xs flex items-center gap-1 mt-1 ${stat.trendUp ? "text-green-500" : "text-red-500"}`}>
                {stat.trendUp ? <IconArrowUpRight className="h-3 w-3" /> : <IconArrowDownRight className="h-3 w-3" />}
                {stat.trend} from last month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Recent Applications</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Job Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Applied</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentApplications.map((app) => (
                  <TableRow key={app.id}>
                    <TableCell className="font-medium">{app.name}</TableCell>
                    <TableCell>{app.job}</TableCell>
                    <TableCell>
                      <Badge variant={app.status === "Offer" ? "default" : "secondary"}>
                        {app.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">{app.date}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>System Health</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>API Response Time</span>
                <span className="font-medium">124ms</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted">
                <div className="h-full w-[85%] rounded-full bg-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Database Load</span>
                <span className="font-medium">32%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted">
                <div className="h-full w-[32%] rounded-full bg-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Storage Usage</span>
                <span className="font-medium">64%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted">
                <div className="h-full w-[64%] rounded-full bg-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
