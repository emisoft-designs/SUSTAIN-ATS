// client/app/(protected)/candidate/[id]/help/page.tsx

'use client'

import { motion } from 'framer-motion'
import { HelpCircle, BookOpen, MessageSquare, Mail, ChevronDown } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

const FAQ = [
  {
    q: 'How does the AI matching system work?',
    a: 'Our AI analyzes your profile, skills, and experience against job requirements to generate a match score. The higher the score, the better the fit. Complete your profile to improve your matches.',
  },
  {
    q: 'How do I withdraw an application?',
    a: 'Go to My Applications, find the application with "Applied" status, and click the Withdraw button. Note: you can only withdraw applications in the "Applied" stage.',
  },
  {
    q: 'How do I prepare for an AI interview?',
    a: 'Once scheduled, you will receive a link to your AI interview environment. Ensure your camera and microphone are working. The interview typically consists of 5 behavioral and technical questions with 2 minutes per answer.',
  },
  {
    q: 'Can I update my CV after applying?',
    a: 'Yes. Update your CV on your Profile page and it will be reflected for any future applications. Existing applications retain the CV version submitted at the time of application.',
  },
  {
    q: 'How do I reschedule an interview?',
    a: 'Navigate to My Interviews, find the scheduled interview, and use the reschedule request feature. The recruiter will review your request and propose new time slots.',
  },
]

export default function CandidateHelpPage() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-3xl mx-auto w-full">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Help & Support</h1>
        <p className="text-muted-foreground text-sm mt-1">Find answers and get in touch with our team</p>
      </motion.div>

      {/* Quick links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { icon: BookOpen, label: 'Documentation', desc: 'Read our guides', color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-950' },
          { icon: MessageSquare, label: 'Live Chat', desc: 'Chat with support', color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950' },
          { icon: Mail, label: 'Email Support', desc: 'support@sustainats.com', color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-950' },
        ].map(item => (
          <Card key={item.label} className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${item.bg}`}>
                <item.icon className={`w-5 h-5 ${item.color}`} />
              </div>
              <div>
                <p className="font-medium text-sm">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="w-4 h-4" />Frequently Asked Questions
          </CardTitle>
          <CardDescription>Quick answers to common questions</CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map((item, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-sm font-medium text-left">{item.q}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">{item.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </main>
  )
}
