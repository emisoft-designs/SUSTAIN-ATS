import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { IconUser, IconBuildingSkyscraper } from "@tabler/icons-react";

const RoleSelectionPage: React.FC = () => {
  const navigate = useNavigate();

  const handleSelectRole = (role: string) => {
    navigate(`/signup?role=${role}`);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Join SUSTAIN ATS</h1>
          <p className="text-muted-foreground mt-2">Choose how you want to use the platform</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card 
            className="cursor-pointer transition-all hover:border-primary hover:shadow-md"
            onClick={() => handleSelectRole("candidate")}
          >
            <CardHeader className="text-center">
              <div className="flex justify-center mb-4">
                <div className="rounded-full bg-primary/10 p-4">
                  <IconUser className="h-8 w-8 text-primary" />
                </div>
              </div>
              <CardTitle>Candidate</CardTitle>
              <CardDescription>
                Find your dream job and manage your applications
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center text-sm text-muted-foreground">
              Build your profile, apply to jobs, and track your progress in real-time.
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-all hover:border-primary hover:shadow-md"
            onClick={() => handleSelectRole("recruiter")}
          >
            <CardHeader className="text-center">
              <div className="flex justify-center mb-4">
                <div className="rounded-full bg-primary/10 p-4">
                  <IconBuildingSkyscraper className="h-8 w-8 text-primary" />
                </div>
              </div>
              <CardTitle>Recruiter / Hiring Manager</CardTitle>
              <CardDescription>
                Hire the best talent for your organization
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center text-sm text-muted-foreground">
              Post jobs, manage candidates, and collaborate with your hiring team.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default RoleSelectionPage;
