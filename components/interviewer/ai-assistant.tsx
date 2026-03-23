'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Sparkles,
  Send,
  Trash2,
  CheckSquare,
  Square,
  Loader2,
  Bot,
  Plus,
  BookOpen,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { useInterviewProcesses, useSelectInterviewQuestions, useAiChat } from '@/hooks'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface ChatMessage {
  id: string
  role: 'user' | 'ai'
  content: string
  timestamp: Date
  questions?: GeneratedQuestion[]
}

interface GeneratedQuestion {
  id: string
  text: string
  category: QuestionCategory
  difficulty: 'easy' | 'medium' | 'hard'
}

type QuestionCategory =
  | 'Technical'
  | 'Behavioral'
  | 'Situational'
  | 'Culture Fit'
  | 'Problem Solving'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const SUGGESTED_PROMPTS = [
  'Generate 5 technical questions for a Senior React Developer',
  'Create behavioral questions for a leadership role',
  'What are good questions for a data science position?',
  'Generate coding assessment questions',
]

const CATEGORY_COLORS: Record<QuestionCategory, string> = {
  Technical: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  Behavioral: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  Situational: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  'Culture Fit': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  'Problem Solving': 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
}

const DIFFICULTY_COLORS: Record<GeneratedQuestion['difficulty'], string> = {
  easy: 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300',
  medium: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  hard: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatTime(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------
function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      className="flex items-start gap-3"
    >
      <Avatar className="h-8 w-8 shrink-0 border">
        <AvatarFallback className="bg-muted">
          <Bot className="h-4 w-4 text-muted-foreground" />
        </AvatarFallback>
      </Avatar>
      <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-3">
        <div className="flex items-center gap-1.5">
          {[0, 0.2, 0.4].map((delay) => (
            <motion.div
              key={delay}
              className="h-2 w-2 rounded-full bg-muted-foreground/50"
              animate={{ opacity: [0.3, 1, 0.3], y: [0, -4, 0] }}
              transition={{ duration: 1, repeat: Infinity, delay }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  )
}

interface MessageBubbleProps {
  message: ChatMessage
  onAddToBank: (questions: GeneratedQuestion[]) => void
}

function MessageBubble({ message, onAddToBank }: MessageBubbleProps) {
  const isUser = message.role === 'user'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      {!isUser && (
        <Avatar className="h-8 w-8 shrink-0 border">
          <AvatarFallback className="bg-muted">
            <Bot className="h-4 w-4 text-muted-foreground" />
          </AvatarFallback>
        </Avatar>
      )}

      <div className={`flex max-w-[80%] flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? 'gradient-brand rounded-tr-sm text-white'
              : 'rounded-tl-sm bg-muted text-foreground'
          }`}
        >
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>

        {message.questions && message.questions.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => onAddToBank(message.questions!)}
          >
            <Plus className="mr-1 h-3 w-3" />
            Add to Question Bank
          </Button>
        )}

        <span className="text-[10px] text-muted-foreground">{formatTime(message.timestamp)}</span>
      </div>
    </motion.div>
  )
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export default function AIAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'ai',
      content:
        "Hello! I'm your AI Interview Assistant. I can help you generate tailored interview questions, analyze candidate responses, and provide interview guidance. What would you like help with today?",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [questionBank, setQuestionBank] = useState<GeneratedQuestion[]>([])
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([])
  const [selectedProcessId, setSelectedProcessId] = useState('')

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const { data: processData } = useInterviewProcesses()
  const { mutate: applyQuestions, isPending: isApplying } = useSelectInterviewQuestions()
  const { mutateAsync: sendAiChat } = useAiChat()

  const processes = processData?.results ?? processData ?? []

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isTyping])

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || isTyping) return

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: trimmed,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, userMsg])
      setInput('')
      setIsTyping(true)

      try {
        const res = await sendAiChat(trimmed)
        const aiMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'ai',
          content: res.content,
          timestamp: new Date(),
          questions: res.questions?.length
            ? res.questions.map(q => ({ ...q, id: crypto.randomUUID() }))
            : undefined,
        }
        setMessages((prev) => [...prev, aiMsg])
      } catch (err: any) {
        toast.error(err?.data?.detail ?? 'AI assistant is temporarily unavailable.')
      } finally {
        setIsTyping(false)
      }
    },
    [isTyping]
  )

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  function addToBank(questions: GeneratedQuestion[]) {
    const existing = new Set(questionBank.map((q) => q.id))
    const newOnes = questions.filter((q) => !existing.has(q.id))
    if (newOnes.length === 0) {
      toast.info('These questions are already in your question bank.')
      return
    }
    setQuestionBank((prev) => [...prev, ...newOnes])
    toast.success(`${newOnes.length} question${newOnes.length > 1 ? 's' : ''} added to question bank.`)
  }

  function toggleQuestion(id: string) {
    setSelectedQuestions((prev) =>
      prev.includes(id) ? prev.filter((q) => q !== id) : [...prev, id]
    )
  }

  function clearBank() {
    setQuestionBank([])
    setSelectedQuestions([])
    toast.info('Question bank cleared.')
  }

  function handleApply() {
    if (!selectedProcessId) {
      toast.error('Please select an interview process.')
      return
    }
    if (selectedQuestions.length === 0) {
      toast.error('Please select at least one question.')
      return
    }
    applyQuestions(
      { processId: selectedProcessId, questionIds: selectedQuestions },
      {
        onSuccess: () => {
          toast.success('Questions applied to the interview process.')
          setSelectedQuestions([])
        },
        onError: () => {
          toast.error('Failed to apply questions. Please try again.')
        },
      }
    )
  }

  return (
    <div className="flex flex-col md:flex-row h-full min-h-[calc(100svh-120px)] gap-4 md:gap-6 p-4 md:p-6">
      {/* ------------------------------------------------------------------ */}
      {/* Left Column: Chat Interface                                          */}
      {/* ------------------------------------------------------------------ */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-1 flex-col"
      >
        <Card className="flex flex-1 flex-col overflow-hidden">
          {/* Chat Header */}
          <CardHeader className="shrink-0 pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-brand">
                  <Sparkles className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle style={{ fontFamily: 'Syne, sans-serif' }} className="text-lg">
                    AI Interview Assistant
                  </CardTitle>
                  <CardDescription className="text-xs">Powered by Gemini</CardDescription>
                </div>
              </div>
              <Badge className="bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300 border-0 text-xs">
                Powered by Gemini
              </Badge>
            </div>
          </CardHeader>

          <Separator />

          {/* Messages Area */}
          <ScrollArea className="flex-1" style={{ height: '500px' }}>
            <div ref={scrollRef} className="flex flex-col gap-4 p-4">
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} onAddToBank={addToBank} />
                ))}
                {isTyping && <TypingIndicator key="typing" />}
              </AnimatePresence>
            </div>
          </ScrollArea>

          {/* Suggested Prompts */}
          {messages.length <= 1 && (
            <div className="shrink-0 px-4 pb-2">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Suggested prompts</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="rounded-full border bg-background px-3 py-1.5 text-xs text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                    disabled={isTyping}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Separator />

          {/* Input Area */}
          <CardContent className="shrink-0 p-4">
            <div className="flex items-end gap-2">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask me to generate interview questions… (Enter to send, Shift+Enter for newline)"
                rows={2}
                className="resize-none flex-1 text-sm"
                disabled={isTyping}
              />
              <Button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || isTyping}
                className="gradient-brand h-10 w-10 shrink-0 p-0 text-white"
                size="icon"
              >
                {isTyping ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* ------------------------------------------------------------------ */}
      {/* Right Column: Question Bank                                          */}
      {/* ------------------------------------------------------------------ */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="flex w-full md:w-[380px] shrink-0 flex-col"
      >
        <Card className="flex flex-1 flex-col overflow-hidden">
          {/* Bank Header */}
          <CardHeader className="shrink-0 pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-muted-foreground" />
                <CardTitle style={{ fontFamily: 'Syne, sans-serif' }} className="text-lg">
                  Question Bank
                </CardTitle>
                {questionBank.length > 0 && (
                  <Badge className="bg-primary/10 text-primary border-0 text-xs">
                    {questionBank.length}
                  </Badge>
                )}
              </div>
              {questionBank.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-destructive hover:text-destructive"
                  onClick={clearBank}
                >
                  <Trash2 className="mr-1 h-3 w-3" />
                  Clear All
                </Button>
              )}
            </div>
          </CardHeader>

          <Separator />

          {/* Questions List */}
          <ScrollArea className="flex-1">
            <div className="flex flex-col gap-2 p-4">
              <AnimatePresence>
                {questionBank.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center gap-3 py-16 text-center"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <BookOpen className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Questions generated in chat will appear here.
                    </p>
                    <p className="text-xs text-muted-foreground/70">
                      Click "Add to Question Bank" on any AI response.
                    </p>
                  </motion.div>
                ) : (
                  questionBank.map((q) => {
                    const isSelected = selectedQuestions.includes(q.id)
                    return (
                      <motion.div
                        key={q.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className={`group rounded-lg border p-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-primary/50 bg-primary/5'
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => toggleQuestion(q.id)}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 shrink-0 text-primary">
                            {isSelected ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm leading-snug text-foreground line-clamp-3">
                              {q.text}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <Badge
                                className={`border-0 text-[10px] px-2 py-0.5 ${CATEGORY_COLORS[q.category]}`}
                              >
                                {q.category}
                              </Badge>
                              <Badge
                                className={`border-0 text-[10px] px-2 py-0.5 capitalize ${DIFFICULTY_COLORS[q.difficulty]}`}
                              >
                                {q.difficulty}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )
                  })
                )}
              </AnimatePresence>
            </div>
          </ScrollArea>

          {/* Apply to Interview Section */}
          {questionBank.length > 0 && (
            <>
              <Separator />
              <CardContent className="shrink-0 space-y-3 p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Apply to Interview
                </p>
                <Select value={selectedProcessId} onValueChange={setSelectedProcessId}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Select a process…" />
                  </SelectTrigger>
                  <SelectContent>
                    {(processes as any[]).length === 0 ? (
                      <SelectItem value="_none" disabled>
                        No processes available
                      </SelectItem>
                    ) : (
                      (processes as any[]).map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.candidate_name} — {p.job_title}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>

                <Button
                  className="gradient-brand w-full text-white"
                  onClick={handleApply}
                  disabled={isApplying || selectedQuestions.length === 0 || !selectedProcessId}
                >
                  {isApplying ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckSquare className="mr-2 h-4 w-4" />
                  )}
                  Apply {selectedQuestions.length > 0 ? `${selectedQuestions.length} ` : ''}Selected Questions
                </Button>
              </CardContent>
            </>
          )}
        </Card>
      </motion.div>
    </div>
  )
}
