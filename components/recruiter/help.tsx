'use client'

import { motion } from 'framer-motion'
import { HelpCircle, Mail, MessageSquare, BookOpen, ExternalLink, Zap, Users, Briefcase, BarChart3 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from '@/components/ui/accordion'

const FAQ_ITEMS = [
  {
    q: 'How do I post a new job listing?',
    a: 'Navigate to Job Posts in the sidebar and click "Post New Job". Fill in the job details including title, description, requirements, salary range, and employment type. Once complete, click Publish to make it visible to candidates.',
  },
  {
    q: 'How does the AI match score work?',
    a: 'Our AI analyzes candidate profiles against your job requirements, comparing skills, experience, education, and location preferences. The match score (0–100%) indicates compatibility — candidates with 80%+ are typically strong fits.',
  },
  {
    q: 'How do I advance a candidate through pipeline stages?',
    a: 'Open the Applications page and click on a candidate\'s row to open their detail panel. Use the "Advance Stage" button to move them to the next pipeline stage, or the decision buttons (Approve / Shortlist / Reject) to record your decision.',
  },
  {
    q: 'How do I schedule an interview?',
    a: 'From the Applications page, open a candidate in the interview stage. The interview process is automatically created when a candidate reaches the interview stage. You can view and manage scheduled interviews on the Interviews page.',
  },
  {
    q: 'Can I edit a published job post?',
    a: 'Yes. Go to Job Posts, find the listing, and click "Edit". You can update any field. Note that changes to salary or key requirements may affect existing match scores.',
  },
  {
    q: 'How do I communicate with candidates?',
    a: 'Use the Messages section to have direct conversations with candidates. Chat rooms are automatically created when a candidate applies or when you initiate contact from a candidate\'s profile.',
  },
  {
    q: 'What do the analytics metrics mean?',
    a: 'The Analytics page shows hiring performance KPIs: Time to Hire (days from application to offer), Offer Acceptance Rate (% of offers accepted), and pipeline conversion rates at each stage. Use these to identify bottlenecks in your hiring process.',
  },
  {
    q: 'How do I unpublish a job that has been filled?',
    a: 'Go to Job Posts, click the "⋯" menu on the job card, and select "Unpublish". This hides it from candidates while preserving all applicant data. You can also use "Delete" to permanently remove it.',
  },
]

const QUICK_LINKS = [
  { icon: Briefcase, label: 'Manage Job Posts',     href: '/recruiter/jobs',         color: 'text-blue-600',   bg: 'bg-blue-50 dark:bg-blue-950' },
  { icon: Users,     label: 'View Candidates',      href: '/recruiter/candidates',    color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-950' },
  { icon: Zap,       label: 'Review Applications',  href: '/recruiter/applications',  color: 'text-amber-600',  bg: 'bg-amber-50 dark:bg-amber-950' },
  { icon: BarChart3, label: 'Check Analytics',      href: '/recruiter/analytics',     color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950' },
]

export default function RecruiterHelpPage() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-3xl mx-auto w-full">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>Help & Support</h1>
        <p className="text-muted-foreground text-sm mt-1">Find answers, guides, and support resources</p>
      </motion.div>

      {/* Quick links */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />Quick Navigation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {QUICK_LINKS.map(link => (
                <a
                  key={link.label}
                  href={link.href}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border ${link.bg} hover:shadow-sm transition-all text-center group`}
                >
                  <div className={`p-2 rounded-lg bg-background shadow-sm group-hover:scale-110 transition-transform`}>
                    <link.icon className={`w-5 h-5 ${link.color}`} />
                  </div>
                  <span className="text-xs font-medium text-foreground">{link.label}</span>
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* FAQ */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-primary" />Frequently Asked Questions
            </CardTitle>
            <CardDescription>Common questions about recruiting on SUSTAIN ATS</CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {FAQ_ITEMS.map((item, i) => (
                <AccordionItem key={i} value={`item-${i}`}>
                  <AccordionTrigger className="text-sm text-left hover:no-underline">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </motion.div>

      {/* Support Options */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-primary" />Contact Support
            </CardTitle>
            <CardDescription>Reach out to our team for additional help</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border hover:border-primary/30 hover:shadow-sm transition-all">
                <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg w-fit mb-3">
                  <Mail className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="text-sm font-semibold mb-1">Email Support</h3>
                <p className="text-xs text-muted-foreground mb-3">
                  Get a response within 24 hours
                </p>
                <Badge variant="outline" className="text-xs">support@sustainats.com</Badge>
              </div>

              <div className="p-4 rounded-xl border hover:border-primary/30 hover:shadow-sm transition-all">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950 rounded-lg w-fit mb-3">
                  <MessageSquare className="w-5 h-5 text-emerald-600" />
                </div>
                <h3 className="text-sm font-semibold mb-1">Live Chat</h3>
                <p className="text-xs text-muted-foreground mb-3">
                  Chat with us Mon–Fri, 9am–6pm
                </p>
                <Button size="sm" variant="outline" className="text-xs h-7 gap-1">
                  Start Chat <ExternalLink className="w-3 h-3" />
                </Button>
              </div>

              <div className="p-4 rounded-xl border hover:border-primary/30 hover:shadow-sm transition-all">
                <div className="p-2 bg-violet-50 dark:bg-violet-950 rounded-lg w-fit mb-3">
                  <BookOpen className="w-5 h-5 text-violet-600" />
                </div>
                <h3 className="text-sm font-semibold mb-1">Documentation</h3>
                <p className="text-xs text-muted-foreground mb-3">
                  Detailed guides and tutorials
                </p>
                <Button size="sm" variant="outline" className="text-xs h-7 gap-1">
                  View Docs <ExternalLink className="w-3 h-3" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </main>
  )
}
