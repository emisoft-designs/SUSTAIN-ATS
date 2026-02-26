import * as React from "react"
import { IconBell, IconSearch, IconX, IconCommand } from "@tabler/icons-react"
import { Button } from "../ui/button"
import { SidebarTrigger } from "../ui/sidebar"
import { Separator } from "../ui/separator"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { cn } from "../../lib/utils"

const notifications = [
  {
    id: 1,
    title: "Interview Scheduled",
    description: "Your interview with TechCorp is tomorrow at 2 PM.",
    time: "2h ago",
    unread: true,
  },
  {
    id: 2,
    title: "New Job Match",
    description: "A new Senior Developer role matches your profile.",
    time: "5h ago",
    unread: true,
  },
  {
    id: 3,
    title: "Application Update",
    description: "InnovateTech has viewed your application.",
    time: "1d ago",
    unread: false,
  },
]

export function CandidateHeader() {
  const [isSearchOpen, setIsSearchOpen] = React.useState(false)

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear sticky top-0 bg-background/95 backdrop-blur z-10">
      <div className="flex w-full items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-semibold truncate">Dashboard</h1>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Dialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
            <DialogTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="flex"
              >
                <IconSearch className="w-5 h-5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] p-0 gap-0 overflow-hidden">
              <DialogHeader className="px-4 py-3 border-b flex flex-row items-center gap-2">
                <IconSearch className="w-5 h-5 text-muted-foreground" />
                <Input 
                  placeholder="Search jobs, applications, messages..." 
                  className="border-none focus-visible:ring-0 h-9 p-0 flex-1 bg-transparent"
                  autoFocus
                />
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded border bg-muted text-[10px] font-medium text-muted-foreground">
                  <IconCommand className="w-3 h-3" />
                  <span>K</span>
                </div>
              </DialogHeader>
              <div className="p-4 max-h-[60vh] overflow-y-auto">
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Recent Searches</h4>
                    <div className="space-y-1">
                      {["Senior Software Engineer", "Berlin Jobs", "Interview Tips"].map((item) => (
                        <button key={item} className="w-full text-left px-2 py-1.5 text-sm rounded-md hover:bg-accent transition-colors flex items-center gap-2">
                          <IconSearch className="w-3 h-3 text-muted-foreground" />
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Quick Actions</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" size="sm" className="justify-start">Apply for Jobs</Button>
                      <Button variant="outline" size="sm" className="justify-start">Update Profile</Button>
                      <Button variant="outline" size="sm" className="justify-start">View Messages</Button>
                      <Button variant="outline" size="sm" className="justify-start">Help Center</Button>
                    </div>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative">
                <IconBell className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-background" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel className="flex items-center justify-between">
                Notifications
                <Button variant="ghost" size="sm" className="text-[10px] h-auto p-0 hover:bg-transparent text-sustain-primary">
                  Mark all as read
                </Button>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="max-h-80 overflow-y-auto">
                {notifications.map((n) => (
                  <DropdownMenuItem key={n.id} className="flex flex-col items-start gap-1 p-3 cursor-pointer">
                    <div className="flex w-full items-center justify-between">
                      <span className={cn("font-semibold text-sm", n.unread && "text-sustain-primary")}>
                        {n.title}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{n.time}</span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {n.description}
                    </p>
                  </DropdownMenuItem>
                ))}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="justify-center text-xs text-sustain-primary font-medium cursor-pointer">
                View all notifications
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
