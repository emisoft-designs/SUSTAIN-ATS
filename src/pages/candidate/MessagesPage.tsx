import * as React from "react"
import { motion } from "motion/react"
import { Card, CardContent } from "../../components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "../../components/ui/avatar"
import { Input } from "../../components/ui/input"
import { Button } from "../../components/ui/button"
import { IconSend, IconSearch, IconDotsVertical, IconChevronLeft } from "@tabler/icons-react"
import { ScrollArea } from "../../components/ui/scroll-area"
import { cn } from "../../lib/utils"

const mockChats = [
  {
    id: "1",
    name: "Sarah Mueller",
    company: "TechCorp GmbH",
    lastMessage: "Looking forward to our interview tomorrow!",
    time: "10:30 AM",
    unread: 2,
    avatar: "/avatars/sarah.jpg",
  },
  {
    id: "2",
    name: "Michael O'Brien",
    company: "InnovateTech Ireland",
    lastMessage: "Could you please upload your degree certificate?",
    time: "Yesterday",
    unread: 0,
    avatar: "/avatars/michael.jpg",
  },
  {
    id: "3",
    name: "HR Team",
    company: "Deutsche Solutions",
    lastMessage: "Your application has been received.",
    time: "Feb 12",
    unread: 0,
    avatar: "/avatars/hr.jpg",
  },
]

export default function MessagesPage() {
  const [selectedChatId, setSelectedChatId] = React.useState<string | null>(mockChats[0].id)
  const [showChatArea, setShowChatArea] = React.useState(false)

  const selectedChat = mockChats.find(c => c.id === selectedChatId) || mockChats[0]

  const handleChatSelect = (chat: typeof mockChats[0]) => {
    setSelectedChatId(chat.id)
    setShowChatArea(true)
  }

  return (
    <motion.div
      className="h-[calc(100vh-140px)] flex flex-col md:flex-row gap-4 md:gap-6 overflow-hidden"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Sidebar - Chat List */}
      <Card className={cn(
        "w-full md:w-80 flex flex-col shrink-0 overflow-hidden transition-all duration-300",
        showChatArea ? "hidden md:flex" : "flex"
      )}>
        <div className="p-4 border-b">
          <h2 className="text-xl font-bold mb-4">Messages</h2>
          <div className="relative">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search messages..." />
          </div>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {mockChats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => handleChatSelect(chat)}
                className={cn(
                  "w-full flex items-start gap-3 p-3 rounded-lg transition-colors",
                  selectedChatId === chat.id ? "bg-accent" : "hover:bg-muted"
                )}
              >
                <Avatar>
                  <AvatarImage src={chat.avatar} />
                  <AvatarFallback>{chat.name[0]}</AvatarFallback>
                </Avatar>
                <div className="flex-1 text-left min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{chat.name}</span>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{chat.time}</span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{chat.company}</p>
                  <p className={cn(
                    "text-xs mt-1 truncate",
                    chat.unread > 0 ? "font-bold text-foreground" : "text-muted-foreground"
                  )}>
                    {chat.lastMessage}
                  </p>
                </div>
                {chat.unread > 0 && (
                  <div className="w-4 h-4 rounded-full bg-sustain-primary text-[10px] text-white flex items-center justify-center shrink-0">
                    {chat.unread}
                  </div>
                )}
              </button>
            ))}
          </div>
        </ScrollArea>
      </Card>

      {/* Main Chat Area */}
      <Card className={cn(
        "flex-1 flex flex-col overflow-hidden transition-all duration-300",
        !showChatArea ? "hidden md:flex" : "flex"
      )}>
        <div className="p-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              className="md:hidden -ml-2"
              onClick={() => setShowChatArea(false)}
            >
              <IconChevronLeft className="w-5 h-5" />
            </Button>
            <Avatar>
              <AvatarImage src={selectedChat.avatar} />
              <AvatarFallback>{selectedChat.name[0]}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h3 className="font-semibold truncate">{selectedChat.name}</h3>
              <p className="text-xs text-muted-foreground truncate">{selectedChat.company}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon">
            <IconDotsVertical className="w-5 h-5" />
          </Button>
        </div>

        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4 max-w-3xl mx-auto">
            <div className="flex justify-center">
              <span className="text-[10px] text-muted-foreground bg-muted px-2 py-1 rounded-full">Today</span>
            </div>
            <div className="flex items-start gap-3 max-w-[90%] sm:max-w-[75%]">
              <Avatar className="w-8 h-8 shrink-0">
                <AvatarImage src={selectedChat.avatar} />
                <AvatarFallback>{selectedChat.name[0]}</AvatarFallback>
              </Avatar>
              <div className="bg-muted p-3 rounded-2xl rounded-tl-none text-sm break-words overflow-hidden max-w-full">
                Hello John! I'm Sarah from TechCorp. Looking forward to our interview tomorrow at 2 PM.
              </div>
            </div>
            <div className="flex items-start gap-3 max-w-[90%] sm:max-w-[75%] ml-auto flex-row-reverse">
              <div className="bg-sustain-primary text-white p-3 rounded-2xl rounded-tr-none text-sm break-words overflow-hidden max-w-full">
                Hi Sarah! Thank you for the reminder. I'll be there. Should I prepare anything specific?
              </div>
            </div>
            <div className="flex items-start gap-3 max-w-[90%] sm:max-w-[75%]">
              <Avatar className="w-8 h-8 shrink-0">
                <AvatarImage src={selectedChat.avatar} />
                <AvatarFallback>{selectedChat.name[0]}</AvatarFallback>
              </Avatar>
              <div className="bg-muted p-3 rounded-2xl rounded-tl-none text-sm break-words overflow-hidden max-w-full">
                Just have your portfolio ready to share. See you then!
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="p-4 border-t">
          <form 
            className="flex gap-2 max-w-3xl mx-auto"
            onSubmit={(e) => e.preventDefault()}
          >
            <Input className="flex-1" placeholder="Type a message..." />
            <Button type="submit" className="bg-sustain-primary hover:bg-sustain-primary/90 shrink-0">
              <IconSend className="w-4 h-4" />
              <span className="sr-only sm:not-sr-only sm:ml-2">Send</span>
            </Button>
          </form>
        </div>
      </Card>
    </motion.div>
  )
}
