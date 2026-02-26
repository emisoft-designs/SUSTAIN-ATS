import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "../components/ui/table";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { IconSearch, IconFilter, IconDownload } from "@tabler/icons-react";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";

const CandidatesPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState("");

  const candidates = [
    { id: "1", name: "Alice Johnson", email: "alice@example.com", role: "Frontend Engineer", status: "Screening", lastActive: "2 hours ago" },
    { id: "2", name: "Bob Smith", email: "bob@example.com", role: "Product Manager", status: "Interview", lastActive: "5 hours ago" },
    { id: "3", name: "Charlie Brown", email: "charlie@example.com", role: "UX Designer", status: "Applied", lastActive: "Yesterday" },
    { id: "4", name: "Diana Prince", email: "diana@example.com", role: "Backend Developer", status: "Offer", lastActive: "2 days ago" },
    { id: "5", name: "Edward Norton", email: "edward@example.com", role: "DevOps Engineer", status: "Rejected", lastActive: "1 week ago" },
  ];

  const filteredCandidates = candidates.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Candidates</h1>
          <p className="text-muted-foreground">Manage and track all applicants in one place.</p>
        </div>
        <Button variant="outline" className="gap-2">
          <IconDownload className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input 
            placeholder="Search candidates by name, email, or role..." 
            className="pl-10" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button variant="outline" className="gap-2">
          <IconFilter className="h-4 w-4" />
          Filters
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Target Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCandidates.map((candidate) => (
                <TableRow key={candidate.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={`https://picsum.photos/seed/${candidate.id}/100/100`} />
                        <AvatarFallback>{candidate.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{candidate.name}</p>
                        <p className="text-xs text-muted-foreground">{candidate.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{candidate.role}</TableCell>
                  <TableCell>
                    <Badge variant={
                      candidate.status === "Offer" ? "default" : 
                      candidate.status === "Rejected" ? "destructive" : "secondary"
                    }>
                      {candidate.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{candidate.lastActive}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm">View Profile</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default CandidatesPage;
