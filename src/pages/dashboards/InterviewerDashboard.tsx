import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { 
  IconCalendar, 
  IconUsers, 
  IconFileText, 
  IconChecklist,
  IconClock,
  IconVideo
} from "@tabler/icons-react";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";

const InterviewerDashboard: React.FC = () => {
  const todayInterviews = [
    { id: "1", candidate: "Alice Johnson", job: "Senior Frontend Engineer", time: "2:00 PM - 3:00 PM", type: "Technical Interview", status: "Upcoming" },
    { id: "2", candidate: "Bob Smith", job: "Product Manager", time: "4:30 PM - 5:30 PM", type: "Culture Fit", status: "Upcoming" },
  ];

  const pendingFeedback = [
    { id: "1", candidate: "Charlie Brown", job: "UX Designer", date: "Yesterday", type: "Portfolio Review" },
    { id: "2", candidate: "Diana Prince", job: "Backend Developer", date: "2 days ago", type: "System Design" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Interviewer Dashboard</h1>
        <p className="text-muted-foreground">Manage your interview schedule and provide feedback.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Interviews Today</CardTitle>
            <IconCalendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">2</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Feedback</CardTitle>
            <IconFileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">2</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Interviews</CardTitle>
            <IconUsers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">48</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Today's Interviews</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {todayInterviews.map((interview) => (
                <div key={interview.id} className="flex items-center gap-4 p-4 border rounded-lg">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <IconVideo className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{interview.candidate}</h3>
                    <p className="text-sm text-muted-foreground">{interview.job}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <IconClock className="h-3 w-3 text-primary" />
                      <span className="text-xs font-medium text-primary">{interview.time}</span>
                      <Badge variant="outline" className="text-[10px] h-4 px-1">{interview.type}</Badge>
                    </div>
                  </div>
                  <Button size="sm">Join</Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {pendingFeedback.map((feedback) => (
                <div key={feedback.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-medium">{feedback.candidate}</h3>
                    <p className="text-sm text-muted-foreground">{feedback.job} • {feedback.type}</p>
                    <p className="text-xs text-muted-foreground mt-1">Interviewed {feedback.date}</p>
                  </div>
                  <Button variant="outline" size="sm" className="gap-2">
                    <IconChecklist className="h-4 w-4" />
                    Submit Feedback
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default InterviewerDashboard;
