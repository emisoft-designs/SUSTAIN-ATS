// client/components/shared/floating-chat.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { Send, X, MessageCircle, Globe, User, Loader2, LogIn } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSendAssistantMessage } from '@/hooks/use-assistant';
import { useAuth } from '@/hooks/use-auth';
import type { AuthUser } from '@/types/auth.types';

interface Message {
  id: string;
  sender_type: 'user' | 'ai';
  message: string;
  created_at: string;
}

interface FloatingChatProps {
  className?: string;
}

// ── Role-aware helpers ────────────────────────────────────────────────────────

function getQuickPrompts(user: AuthUser | null): string[] {
  if (!user) {
    return [
      'Am I eligible to apply?',
      'What STEM jobs are available?',
      'How does the selection process work?',
    ];
  }
  if (user.role === 'recruiter' || user.role === 'admin') {
    return [
      'How do I post a new job?',
      'How are candidates ranked and matched?',
      'What is the SUSTAIN candidate journey?',
    ];
  }
  // candidate / interviewer / board
  return [
    'How do I improve my match score?',
    'What documents do I need to apply?',
    'What happens after I submit my application?',
  ];
}

function buildWelcomeText(user: AuthUser | null): string {
  if (user) {
    const name = user.first_name ? `, ${user.first_name}` : '';
    if (user.role === 'recruiter' || user.role === 'admin') {
      return (
        `Welcome back${name}!\n\n` +
        `As a recruiter on the SUSTAIN platform, I can help you with:\n` +
        `• Posting and managing job listings\n` +
        `• Understanding how candidate matching works\n` +
        `• The SUSTAIN talent pipeline from Nigeria\n` +
        `• Programme timelines and partner support\n\n` +
        `What would you like to know?`
      );
    }
    return (
      `Welcome back${name}!\n\n` +
      `I'm your SUSTAIN Assistant. I can help with general programme questions:\n` +
      `• Eligibility & the application process\n` +
      `• Understanding your match score\n` +
      `• The 5-phase candidate journey\n` +
      `• Pre-Departure Training & visa guidance\n\n` +
      `For details specific to your profile or application, please use your dashboard.\n\n` +
      `How can I assist you today?`
    );
  }
  return (
    `Welcome to SUSTAIN Europe!\n\n` +
    `I'm your AI guide for the Scaling Up STEM Talent from Africa in Europe programme — ` +
    `a Seefar Foundation initiative funded by the European Union.\n\n` +
    `I can help you with:\n` +
    `• Eligibility & Application\n` +
    `• STEM Opportunities in Germany and Ireland\n` +
    `• The 5-phase candidate journey\n` +
    `• Pre-Departure Training\n` +
    `• Employer Partnerships\n\n` +
    `Sign in to unlock personalised assistance with your profile and application.\n\n` +
    `Are you a STEM professional exploring opportunities, or an employer looking to connect with talent?`
  );
}

export default function FloatingChat({ className }: FloatingChatProps) {
  const { user, isAuthenticated } = useAuth();

  const [isOpen, setIsOpen]               = useState(false);
  const [messages, setMessages]           = useState<Message[]>([]);
  const [inputMessage, setInputMessage]   = useState('');
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const [isVisible, setIsVisible]         = useState(false);
  const [sessionId]                       = useState(
    () => `sustain_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`
  );
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef       = useRef<HTMLInputElement>(null);

  const mutation     = useSendAssistantMessage();
  const prompts      = getQuickPrompts(user);
  const isRecruiter  = user?.role === 'recruiter' || user?.role === 'admin';

  useEffect(() => {
    const t = setTimeout(() => setIsVisible(true), 800);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([{
        id:          'welcome',
        sender_type: 'ai',
        message:     buildWelcomeText(user),
        created_at:  new Date().toISOString(),
      }]);
    }
    if (isOpen) {
      // Focus input after panel animation
      const t = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(t);
    }
  }, [isOpen, messages.length]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || mutation.isPending) return;

    const userMessage: Message = {
      id:          `user_${Date.now()}`,
      sender_type: 'user',
      message:     inputMessage,
      created_at:  new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    const question = inputMessage;
    setInputMessage('');

    try {
      const reply = await mutation.mutateAsync({ message: question, session_id: sessionId });

      setMessages(prev => [...prev, {
        id:          `ai_${Date.now()}`,
        sender_type: 'ai',
        message:     reply,
        created_at:  new Date().toISOString(),
      }]);

      if (!isOpen) setHasNewMessage(true);
    } catch {
      setMessages(prev => [...prev, {
        id:          `error_${Date.now()}`,
        sender_type: 'ai',
        message:     "I'm having trouble connecting right now. Please try again or visit seefar.org for direct support.",
        created_at:  new Date().toISOString(),
      }]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleOpen = () => {
    setIsOpen(o => !o);
    setHasNewMessage(false);
  };

  return (
    <div
      className={cn(
        'fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end',
        'transition-all duration-500',
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8',
        className,
      )}
    >
      {/* ── Chat Panel ────────────────────────────────────────────────── */}
      {isOpen && (
        <div
          className={cn(
            'mb-3 flex flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl',
            // Mobile-first: near-full viewport width; fixed width on sm+
            'w-[calc(100vw-2rem)] sm:w-[380px]',
            // Height: fill available viewport on tiny screens, cap on larger ones
            'h-[min(520px,calc(100svh-6rem))]',
          )}
          style={{ boxShadow: '0 20px 60px rgba(0,60,30,0.18)' }}
        >
          {/* Header */}
          <div
            className="flex flex-shrink-0 items-center justify-between px-4 py-3"
            style={{ background: 'linear-gradient(135deg, #0b3d2e 0%, #1a6644 60%, #2a8a5a 100%)' }}
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 ring-2 ring-white/30">
                  <Globe className="h-4 w-4 text-white" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0b3d2e] bg-emerald-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-white">SUSTAIN Assistant</h3>
                {isAuthenticated && user ? (
                  <p className="flex items-center gap-1 text-[10px] text-emerald-200">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {isRecruiter ? 'Recruiter' : 'Candidate'} · {user.first_name || user.email}
                  </p>
                ) : (
                  <p className="flex items-center gap-1 text-[10px] text-emerald-200">
                    <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    Seefar Foundation · EU-Funded Programme
                  </p>
                )}
              </div>
            </div>
            <button
              className="rounded-lg p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Programme tags */}
          <div className="flex flex-shrink-0 flex-wrap gap-1.5 border-b border-border bg-muted/30 px-3 py-2">
            {['🇳🇬 Nigeria', '🇩🇪 Germany', '🇮🇪 Ireland'].map(tag => (
              <span key={tag} className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                {tag}
              </span>
            ))}
            <span className="ml-auto rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-800">
              🇪🇺 EU Funded
            </span>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-muted/20 px-3 py-3">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={cn('flex gap-2', msg.sender_type === 'user' ? 'justify-end' : 'justify-start')}
              >
                {msg.sender_type === 'ai' && (
                  <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] shadow">
                    <Globe className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
                <div className={cn(
                  'max-w-[78%] rounded-2xl px-3 py-2 text-sm leading-relaxed',
                  msg.sender_type === 'user'
                    ? 'rounded-tr-sm bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] text-white shadow'
                    : 'rounded-tl-sm border border-border bg-card text-foreground shadow-sm',
                )}>
                  <div className="whitespace-pre-wrap text-[13px]">{msg.message}</div>
                </div>
                {msg.sender_type === 'user' && (
                  <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-muted">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>
            ))}

            {mutation.isPending && (
              <div className="flex gap-2 justify-start">
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] shadow">
                  <Globe className="h-3.5 w-3.5 text-white" />
                </div>
                <div className="rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 shadow-sm">
                  <div className="flex items-center gap-1.5">
                    <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-500" />
                    <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-500" style={{ animationDelay: '0.15s' }} />
                    <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-500" style={{ animationDelay: '0.3s' }} />
                  </div>
                </div>
              </div>
            )}

            {/* Quick prompts — only shown after the welcome message */}
            {messages.length === 1 && !mutation.isPending && (
              <div className="flex flex-col gap-1.5 pt-1">
                {prompts.map((prompt: string) => (
                  <button
                    key={prompt}
                    onClick={() => setInputMessage(prompt)}
                    className="rounded-xl border border-emerald-200 bg-background px-3 py-1.5 text-left text-[12px] text-emerald-800 shadow-sm transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/20"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="flex-shrink-0 border-t border-border bg-background px-3 pb-3 pt-2">
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                placeholder="Ask about SUSTAIN Europe..."
                value={inputMessage}
                onChange={e => setInputMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={mutation.isPending}
                className="flex-1 rounded-xl border border-emerald-200 bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              <button
                onClick={handleSendMessage}
                disabled={mutation.isPending || !inputMessage.trim()}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] text-white shadow transition-all hover:opacity-90 disabled:opacity-40"
                aria-label="Send message"
              >
                {mutation.isPending
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Send className="h-4 w-4" />
                }
              </button>
            </div>
            {!isAuthenticated && (
              <a
                href="/login"
                className="mt-1.5 flex items-center justify-center gap-1 text-[11px] text-emerald-700 hover:underline dark:text-emerald-400"
              >
                <LogIn className="h-3 w-3" />
                Sign in for personalised assistance
              </a>
            )}
            <p className="mt-1 text-center text-[10px] text-muted-foreground">
              AI-powered · Seefar SUSTAIN Programme · Available 24/7
            </p>
          </div>
        </div>
      )}

      {/* ── Floating Button ────────────────────────────────────────────── */}
      <button
        onClick={handleOpen}
        className="relative flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-2xl transition-all duration-200 hover:scale-105 active:scale-95"
        style={{
          background:  'linear-gradient(135deg, #0b3d2e 0%, #1a6644 60%, #2a8a5a 100%)',
          boxShadow:   '0 8px 30px rgba(11,61,46,0.4)',
        }}
        aria-label={isOpen ? 'Close SUSTAIN chat' : 'Open SUSTAIN chat assistant'}
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {hasNewMessage && !isOpen && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow">!</span>
        )}
        {!isOpen && (
          <span className="absolute inset-0 animate-ping rounded-2xl ring-2 ring-emerald-400/40" />
        )}
      </button>
    </div>
  );
}
