import * as React from "react"
import { motion } from "motion/react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Textarea } from "../../components/ui/textarea"
import { Label } from "../../components/ui/label"
import { IconHelp, IconMail, IconPhone, IconMessage, IconSearch, IconChevronRight } from "@tabler/icons-react"

const faqs = [
  {
    question: "How do I track my application status?",
    answer: "You can track your application status in the 'My Applications' section of your dashboard. Each application will show its current stage (e.g., Applied, Screening, Interview).",
  },
  {
    question: "Can I edit my profile after applying?",
    answer: "Yes, you can update your profile at any time. Recruiters will see the latest version of your profile when they review your application.",
  },
  {
    question: "What is an AI Interview?",
    answer: "An AI Interview is an automated screening process where you'll be asked a series of technical or behavioral questions. Your responses will be evaluated by our AI system to help recruiters understand your skills better.",
  },
  {
    question: "How do I upload multiple CVs?",
    answer: "You can manage all your documents in the 'Documents' section. You can upload multiple files and mark one as your 'Primary' CV.",
  },
]

export default function HelpPage() {
  return (
    <motion.div
      className="max-w-4xl mx-auto space-y-8"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">How can we help?</h1>
        <p className="text-muted-foreground text-lg">
          Search our knowledge base or get in touch with our support team.
        </p>
        <div className="relative max-w-xl mx-auto">
          <IconSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input className="pl-12 h-12 text-lg rounded-full" placeholder="Search for help..." />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="text-center hover:shadow-md transition-shadow">
          <CardHeader>
            <div className="mx-auto p-3 rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/30 mb-2">
              <IconMail className="w-6 h-6" />
            </div>
            <CardTitle className="text-base">Email Support</CardTitle>
            <CardDescription>Get a response within 24 hours</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Send Email</Button>
          </CardContent>
        </Card>
        <Card className="text-center hover:shadow-md transition-shadow">
          <CardHeader>
            <div className="mx-auto p-3 rounded-full bg-green-100 text-green-600 dark:bg-green-900/30 mb-2">
              <IconMessage className="w-6 h-6" />
            </div>
            <CardTitle className="text-base">Live Chat</CardTitle>
            <CardDescription>Available Mon-Fri, 9am-5pm</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Start Chat</Button>
          </CardContent>
        </Card>
        <Card className="text-center hover:shadow-md transition-shadow">
          <CardHeader>
            <div className="mx-auto p-3 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/30 mb-2">
              <IconPhone className="w-6 h-6" />
            </div>
            <CardTitle className="text-base">Phone Support</CardTitle>
            <CardDescription>Call us for urgent issues</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Call Now</Button>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <h2 className="text-2xl font-bold">Frequently Asked Questions</h2>
        <div className="grid gap-4">
          {faqs.map((faq, index) => (
            <Card key={index} className="group cursor-pointer hover:border-sustain-primary/50 transition-colors">
              <CardHeader className="p-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold group-hover:text-sustain-primary transition-colors">
                    {faq.question}
                  </CardTitle>
                  <IconChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                </div>
                <CardDescription className="mt-2 text-sm leading-relaxed">
                  {faq.answer}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Still need help?</CardTitle>
          <CardDescription>Send us a message and we'll get back to you as soon as possible.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input id="subject" placeholder="What do you need help with?" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Input id="category" placeholder="e.g. Technical Issue" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <Textarea id="message" placeholder="Describe your issue in detail..." className="h-32" />
          </div>
          <Button className="bg-sustain-primary hover:bg-sustain-primary/90">Submit Request</Button>
        </CardContent>
      </Card>
    </motion.div>
  )
}
