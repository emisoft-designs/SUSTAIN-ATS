// client/components/shared/floating-chat.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { Send, X, MessageCircle, Globe, User, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AUTH_TOKEN_KEY } from '@/constants';

interface Message {
  id: string;
  sender_type: 'user' | 'ai';
  message: string;
  created_at: string;
}

interface FloatingChatProps {
  className?: string;
}

// Same-origin Next.js route — proxies to Django server-side (no CORS issue).
const ASSISTANT_URL = '/api/chat';

const quickPrompts = [
  'Am I eligible to apply?',
  'What STEM jobs are available?',
  'How does the selection process work?',
];

export default function FloatingChat({ className }: FloatingChatProps) {
  const [isOpen, setIsOpen]             = useState(false);
  const [messages, setMessages]         = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading]       = useState(false);
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const [isVisible, setIsVisible]       = useState(false);
  const [sessionId]                     = useState(
    () => `sustain_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  );
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
        id: 'welcome',
        sender_type: 'ai',
        message: `Welcome to SUSTAIN Europe!\n\nI'm your AI guide for the Scaling Up STEM Talent from Africa in Europe programme — a Seefar Foundation initiative funded by the European Union.\n\nI can help you with:\n• Eligibility & Application\n• STEM Opportunities in Germany and Ireland\n• The 5-phase candidate journey\n• Pre-Departure Training\n• Employer Partnerships\n\nAre you a STEM professional exploring opportunities, or an employer looking to connect with talent?`,
        created_at: new Date().toISOString(),
      }]);
    }
  }, [isOpen, messages.length]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user_${Date.now()}`,
      sender_type: 'user',
      message: inputMessage,
      created_at: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    const question = inputMessage;
    setInputMessage('');
    setIsLoading(true);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(ASSISTANT_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: question, session_id: sessionId }),
      });

      const data = await response.json();
      const reply: string = data?.data?.message ?? data?.message ?? 'Sorry, I could not process that.';

      setMessages(prev => [...prev, {
        id: `ai_${Date.now()}`,
        sender_type: 'ai',
        message: reply,
        created_at: new Date().toISOString(),
      }]);

      if (!isOpen) setHasNewMessage(true);
    } catch {
      setMessages(prev => [...prev, {
        id: `error_${Date.now()}`,
        sender_type: 'ai',
        message: "I'm having trouble connecting right now. Please try again or visit seefar.org for direct support.",
        created_at: new Date().toISOString(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div
      className={cn(
        'fixed bottom-6 right-6 z-50 flex flex-col items-end transition-all duration-500',
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8',
        className,
      )}
    >
      {/* Chat Window */}
      {isOpen && (
        <div
          className="mb-4 w-[360px] flex flex-col shadow-2xl rounded-2xl overflow-hidden border border-border bg-background"
          style={{ height: '420px', boxShadow: '0 20px 60px rgba(0,60,30,0.18)' }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{ background: 'linear-gradient(135deg, #0b3d2e 0%, #1a6644 60%, #2a8a5a 100%)' }}
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center ring-2 ring-white/30">
                  <Globe className="h-4 w-4 text-white" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 border-2 border-[#0b3d2e]" />
              </div>
              <div>
                <h3 className="font-semibold text-sm text-white tracking-tight">SUSTAIN Assistant</h3>
                <p className="text-[10px] text-emerald-200 flex items-center gap-1">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Seefar Foundation · EU-Funded Programme
                </p>
              </div>
            </div>
            <button
              className="text-white/70 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Programme tags */}
          <div className="flex gap-1.5 px-3 py-2 bg-muted/30 border-b border-border">
            {['🇳🇬 Nigeria', '🇩🇪 Germany', '🇮🇪 Ireland'].map(tag => (
              <span key={tag} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {tag}
              </span>
            ))}
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 ml-auto">
              🇪🇺 EU Funded
            </span>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-muted/20">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={cn('flex gap-2', msg.sender_type === 'user' ? 'justify-end' : 'justify-start')}
              >
                {msg.sender_type === 'ai' && (
                  <div className="flex-shrink-0 h-7 w-7 rounded-full bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] flex items-center justify-center mt-0.5 shadow">
                    <Globe className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
                <div className={cn(
                  'px-3 py-2 rounded-2xl text-sm max-w-[75%] leading-relaxed',
                  msg.sender_type === 'user'
                    ? 'bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] text-white rounded-tr-sm shadow'
                    : 'bg-card text-foreground rounded-tl-sm shadow-sm border border-border',
                )}>
                  <div className="whitespace-pre-wrap text-[13px]">{msg.message}</div>
                </div>
                {msg.sender_type === 'user' && (
                  <div className="flex-shrink-0 h-7 w-7 rounded-full bg-muted flex items-center justify-center mt-0.5">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2 justify-start">
                <div className="flex-shrink-0 h-7 w-7 rounded-full bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] flex items-center justify-center shadow">
                  <Globe className="h-3.5 w-3.5 text-white" />
                </div>
                <div className="bg-card border border-border px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                  </div>
                </div>
              </div>
            )}

            {/* Quick prompts — only on welcome */}
            {messages.length === 1 && !isLoading && (
              <div className="flex flex-col gap-1.5 pt-1">
                {quickPrompts.map(prompt => (
                  <button
                    key={prompt}
                    onClick={() => setInputMessage(prompt)}
                    className="text-left text-[12px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-background hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-emerald-800 dark:text-emerald-400 transition-colors shadow-sm"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="px-3 pt-2 pb-3 bg-background border-t border-border">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ask about SUSTAIN Europe..."
                value={inputMessage}
                onChange={e => setInputMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                className="flex-1 text-[13px] px-3 py-2 rounded-xl border border-emerald-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-background text-foreground placeholder:text-muted-foreground"
              />
              <button
                onClick={handleSendMessage}
                disabled={isLoading || !inputMessage.trim()}
                className="flex-shrink-0 h-9 w-9 rounded-xl bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-all shadow"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
              AI-powered · Seefar SUSTAIN Programme · Available 24/7
            </p>
          </div>
        </div>
      )}

      {/* Floating Button */}
      <button
        onClick={() => { setIsOpen(o => !o); setHasNewMessage(false); }}
        className="relative h-14 w-14 rounded-2xl flex items-center justify-center text-white shadow-2xl transition-all duration-200 hover:scale-105 active:scale-95"
        style={{
          background: 'linear-gradient(135deg, #0b3d2e 0%, #1a6644 60%, #2a8a5a 100%)',
          boxShadow: '0 8px 30px rgba(11,61,46,0.4)',
        }}
        aria-label="Open SUSTAIN chat assistant"
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {hasNewMessage && !isOpen && (
          <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow">!</span>
        )}
        {!isOpen && (
          <span className="absolute inset-0 rounded-2xl ring-2 ring-emerald-400/40 animate-ping" />
        )}
      </button>
    </div>
  );
}
