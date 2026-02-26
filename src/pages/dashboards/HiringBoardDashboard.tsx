import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { 
  IconUsers, 
  IconBriefcase, 
  IconFileText, 
  IconCheck,
  IconX,
  IconMessageCircle
} from "@tabler/icons-react";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "../../components/ui/avatar";

const HiringBoardDashboard: React.FC = () => {
  const pendingDecisions = [
    { 
      id: "1", 
      candidate: "Alice Johnson", 
      job: "Senior Frontend Engineer", 
      score: 8.5, 
      interviews: 3, 
      feedback: "Strong technical skills, good cultural fit.",
      avatar: "https://picsum.photos/seed/alice/100/100"
    },
    { 
      id: "2", 
      candidate: "Bob Smith", 
      job: "Product Manager", 
      score: 7.8, 
      interviews: 2, 
      feedback: "Excellent communication, but needs more experience in SaaS.",
      avatar: "https://picsum.photos/seed/bob/100/100"
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Hiring Board Dashboard</h1>
        <p className="text-muted-foreground">Review final candidates and make hiring decisions.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Decisions</CardTitle>
            <IconUsers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">5</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Positions</CardTitle>
            <IconBriefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hires This Month</CardTitle>
            <IconCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">8</div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold">Candidates Awaiting Decision</h2>
        <div className="grid gap-6">
          {pendingDecisions.map((candidate) => (
            <Card key={candidate.id}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-6">
                  <div className="flex flex-col items-center gap-2">
                    <Avatar className="h-20 w-20">
                      <AvatarImage src={candidate.avatar} />
                      <AvatarFallback>{candidate.candidate.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div className="text-center">
                      <p className="font-bold">{candidate.candidate}</p>
                      <Badge variant="secondary" className="mt-1">Score: {candidate.score}/10</Badge>
                    </div>
                  </div>
                  
                  <div className="flex-1 space-y-4">
                    <div>
                      <h3 className="text-lg font-semibold">{candidate.job}</h3>
                      <p className="text-sm text-muted-foreground">{candidate.interviews} Interviews Completed</p>
                    </div>
                    
                    <div className="rounded-lg bg-muted p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <IconMessageCircle className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium">Latest Feedback Summary</span>
                      </div>
                      <p className="text-sm italic text-muted-foreground">"{candidate.feedback}"</p>
                    </div>
                    
                    <div className="flex flex-wrap gap-3 pt-2">
                      <Button variant="default" className="gap-2 bg-green-600 hover:bg-green-700">
                        <IconCheck className="h-4 w-4" />
                        Approve Hire
                      </Button>
                      <Button variant="outline" className="gap-2 text-red-600 hover:text-red-700 hover:bg-red-50">
                        <IconX className="h-4 w-4" />
                        Reject
                      </Button>
                      <Button variant="secondary" className="gap-2">
                        <IconFileText className="h-4 w-4" />
                        Full Dossier
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HiringBoardDashboard;
