import React, { useState, useMemo } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { 
  IconSearch, 
  IconPlus, 
  IconMapPin, 
  IconBriefcase, 
  IconClock, 
  IconFilter, 
  IconArchive, 
  IconRotate, 
  IconCalendar,
  IconChevronDown,
  IconX
} from "@tabler/icons-react";
import { useAuth } from "../context/AuthContext";
import { useJobs, Job } from "../lib/hooks/useJobs";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { CreateJobForm } from "../components/jobs/CreateJobForm";
import { Checkbox } from "../components/ui/checkbox";
import { cn } from "../lib/utils";

const JobsPage: React.FC = () => {
  const { user } = useAuth();
  const { jobs, loading, refetch } = useJobs();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewingJob, setViewingJob] = useState<Job | null>(null);
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: "", end: "" });

  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      const matchesSearch = job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          job.department.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter.length === 0 || statusFilter.includes(job.status);
      
      let matchesDate = true;
      if (dateRange.start) {
        matchesDate = matchesDate && new Date(job.postedDate) >= new Date(dateRange.start);
      }
      if (dateRange.end) {
        matchesDate = matchesDate && new Date(job.postedDate) <= new Date(dateRange.end);
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [jobs, searchTerm, statusFilter, dateRange]);

  const toggleJobSelection = (jobId: string) => {
    setSelectedJobs(prev => 
      prev.includes(jobId) ? prev.filter(id => id !== jobId) : [...prev, jobId]
    );
  };

  const handleBulkAction = (action: 'archive' | 'reopen') => {
    toast.success(`${action === 'archive' ? 'Archived' : 'Reopened'} ${selectedJobs.length} jobs`);
    setSelectedJobs([]);
    // In a real app, call API then refetch
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter([]);
    setDateRange({ start: "", end: "" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Openings</h1>
          <p className="text-muted-foreground">Browse and manage career opportunities.</p>
        </div>
        {(user?.role === "admin" || user?.role === "recruiter") && (
          <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
            <DialogTrigger asChild>
              <Button className="bg-sustain-primary hover:bg-sustain-primary/90 gap-2">
                <IconPlus className="h-4 w-4" />
                Post New Job
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Post a New Job</DialogTitle>
                <DialogDescription>
                  Fill in the details below to create a new job opening.
                </DialogDescription>
              </DialogHeader>
              <CreateJobForm onSuccess={() => {
                setIsCreateModalOpen(false);
                refetch();
              }} />
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input 
              placeholder="Search by title or department..." 
              className="pl-10" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <IconFilter className="h-4 w-4" />
                Status
                {statusFilter.length > 0 && (
                  <Badge variant="secondary" className="ml-1 px-1 h-5 min-w-5 flex items-center justify-center">
                    {statusFilter.length}
                  </Badge>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Filter by Status</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {['Active', 'Paused', 'Closed', 'Draft'].map((status) => (
                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                  <Checkbox
                    checked={statusFilter.includes(status)}
                    onCheckedChange={(checked) => {
                      setStatusFilter(prev => 
                        checked ? [...prev, status] : prev.filter(s => s !== status)
                      );
                    }}
                    className="mr-2"
                  />
                  {status}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <IconCalendar className="h-4 w-4" />
                Date Range
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="p-4 w-64">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium">Start Date</label>
                  <Input 
                    type="date" 
                    value={dateRange.start} 
                    onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium">End Date</label>
                  <Input 
                    type="date" 
                    value={dateRange.end} 
                    onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                  />
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="w-full text-xs"
                  onClick={() => setDateRange({ start: "", end: "" })}
                >
                  Reset Dates
                </Button>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {(searchTerm || statusFilter.length > 0 || dateRange.start || dateRange.end) && (
            <Button variant="ghost" onClick={clearFilters} className="text-muted-foreground h-9 px-2">
              <IconX className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </div>

        {selectedJobs.length > 0 && (
          <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg animate-in fade-in slide-in-from-top-2">
            <span className="text-sm font-medium ml-2">{selectedJobs.length} jobs selected</span>
            <div className="ml-auto flex gap-2">
              <Button 
                size="sm" 
                variant="outline" 
                className="gap-2"
                onClick={() => handleBulkAction('archive')}
              >
                <IconArchive className="h-4 w-4" />
                Archive
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                className="gap-2"
                onClick={() => handleBulkAction('reopen')}
              >
                <IconRotate className="h-4 w-4" />
                Reopen
              </Button>
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={() => setSelectedJobs([])}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-sustain-primary border-t-transparent"></div>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredJobs.length > 0 ? (
            filteredJobs.map((job) => (
              <Card key={job.id} className={cn(
                "hover:border-sustain-primary transition-all duration-200",
                selectedJobs.includes(job.id) && "border-sustain-primary bg-sustain-primary/5"
              )}>
                <CardContent className="p-4 sm:p-6">
                  <div className="flex gap-4">
                    {(user?.role === "admin" || user?.role === "recruiter") && (
                      <div className="pt-1">
                        <Checkbox 
                          checked={selectedJobs.includes(job.id)}
                          onCheckedChange={() => toggleJobSelection(job.id)}
                        />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
                        <div>
                          <h3 className="font-bold text-lg sm:text-xl">{job.title}</h3>
                          <p className="text-sustain-primary font-medium text-sm">{job.department}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={job.status === "Active" ? "default" : "secondary"} className={cn(
                            job.status === "Active" ? "bg-green-100 text-green-700 hover:bg-green-100" :
                            job.status === "Paused" ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-100" :
                            job.status === "Closed" ? "bg-red-100 text-red-700 hover:bg-red-100" :
                            "bg-gray-100 text-gray-700 hover:bg-gray-100"
                          )}>
                            {job.status}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">Posted {job.postedDate}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground mb-6">
                        <div className="flex items-center gap-1.5">
                          <IconMapPin className="h-4 w-4 text-sustain-primary" />
                          {job.location}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <IconBriefcase className="h-4 w-4 text-sustain-primary" />
                          {job.type}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <IconClock className="h-4 w-4 text-sustain-primary" />
                          {job.salary}
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Button className="flex-1 bg-sustain-primary hover:bg-sustain-primary/90">
                          {user?.role === "candidate" ? "Apply Now" : "Manage Applicants"}
                          {job.applicants > 0 && (
                            <Badge variant="secondary" className="ml-2 bg-white/20 text-white border-none">
                              {job.applicants}
                            </Badge>
                          )}
                        </Button>
                        <Button variant="outline" onClick={() => setViewingJob(job)}>View Details</Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="text-center py-12 border rounded-lg bg-muted/20">
              <p className="text-muted-foreground">No jobs found matching your criteria.</p>
              <Button variant="link" onClick={clearFilters}>Clear all filters</Button>
            </div>
          )}
        </div>
      )}

      {/* Job Details Modal */}
      <Dialog open={!!viewingJob} onOpenChange={(open) => !open && setViewingJob(null)}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          {viewingJob && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between pr-6">
                  <div>
                    <DialogTitle className="text-2xl">{viewingJob.title}</DialogTitle>
                    <DialogDescription className="text-sustain-primary font-medium">
                      {viewingJob.department} • {viewingJob.location}
                    </DialogDescription>
                  </div>
                  <Badge variant="outline">{viewingJob.type}</Badge>
                </div>
              </DialogHeader>
              <div className="space-y-6 py-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Salary</p>
                    <p className="text-sm font-medium">{viewingJob.salary}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Type</p>
                    <p className="text-sm font-medium">{viewingJob.type}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Status</p>
                    <p className="text-sm font-medium">{viewingJob.status}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Posted</p>
                    <p className="text-sm font-medium">{viewingJob.postedDate}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="font-bold text-lg flex items-center gap-2">
                    <div className="w-1 h-5 bg-sustain-primary rounded-full" />
                    Job Description
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {viewingJob.description}
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-bold text-lg flex items-center gap-2">
                    <div className="w-1 h-5 bg-sustain-primary rounded-full" />
                    Requirements
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {viewingJob.requirements}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button variant="outline" onClick={() => setViewingJob(null)}>Close</Button>
                <Button className="bg-sustain-primary hover:bg-sustain-primary/90">
                  {user?.role === "candidate" ? "Apply for this Position" : "Edit Job Details"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default JobsPage;
