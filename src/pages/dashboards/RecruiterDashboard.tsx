import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { 
  IconBriefcase, 
  IconUsers, 
  IconCalendar, 
  IconPlus,
  IconSearch
} from "@tabler/icons-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";

const RecruiterDashboard: React.FC = () => {
  const activeJobs = [
    { id: "1", title: "Senior Frontend Engineer", department: "Engineering", applicants: 24, status: "Active" },
    { id: "2", title: "Product Manager", department: "Product", applicants: 12, status: "Active" },
    { id: "3", title: "UX Designer", department: "Design", applicants: 8, status: "Paused" },
  ];

  const upcomingInterviews = [
    { id: "1", candidate: "Alice Johnson", job: "Senior Frontend Engineer", time: "Today, 2:00 PM", type: "Technical" },
    { id: "2", candidate: "Bob Smith", job: "Product Manager", time: "Tomorrow, 10:00 AM", type: "Culture Fit" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Recruiter Dashboard</h1>
          <p className="text-muted-foreground">Manage your jobs and candidates efficiently.</p>
        </div>
        <Button className="gap-2">
          <IconPlus className="h-4 w-4" />
          Post New Job
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Jobs</CardTitle>
            <IconBriefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Candidates</CardTitle>
            <IconUsers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">458</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Interviews This Week</CardTitle>
            <IconCalendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">18</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Active Job Openings</CardTitle>
            <div className="relative w-48">
              <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search jobs..." className="pl-8" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activeJobs.map((job) => (
                <div key={job.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors">
                  <div>
                    <h3 className="font-medium">{job.title}</h3>
                    <p className="text-sm text-muted-foreground">{job.department}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm font-medium">{job.applicants} Applicants</p>
                      <Badge variant={job.status === "Active" ? "default" : "secondary"}>
                        {job.status}
                      </Badge>
                    </div>
                    <Button variant="ghost" size="sm">View</Button>
                  </div>
                </div>
              ))}
            </div>
            <Button variant="link" className="w-full mt-4">View All Jobs</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Interviews</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingInterviews.map((interview) => (
                <div key={interview.id} className="flex items-center gap-4 p-4 border rounded-lg">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                    <IconCalendar className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{interview.candidate}</h3>
                    <p className="text-sm text-muted-foreground">{interview.job} • {interview.type}</p>
                    <p className="text-xs text-primary font-medium mt-1">{interview.time}</p>
                  </div>
                  <Button variant="outline" size="sm">Details</Button>
                </div>
              ))}
            </div>
            <Button variant="link" className="w-full mt-4">View Calendar</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RecruiterDashboard;
