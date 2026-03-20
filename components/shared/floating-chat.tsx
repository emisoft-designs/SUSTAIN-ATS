// client/components/shared/floating-chat.tsx

'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageCircle, X, Send, Bot, User, Globe, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  sender_type: 'user' | 'ai';
  message: string;
  created_at: string;
}

interface FloatingChatProps {
  className?: string;
}

export default function FloatingChat({ className }: FloatingChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(() => `sustain_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const welcomeMessage: Message = {
        id: 'welcome',
        sender_type: 'ai',
        message: `Welcome to SUSTAIN Europe! 🌍

I'm your AI guide for the Scaling Up STEM Talent from Africa in Europe programme — a Seefar Foundation initiative funded by the European Union.

I can help you with:

🎓 **Eligibility & Application** — Who can apply and how
🔬 **STEM Opportunities** — Jobs in Germany and Ireland
📋 **Selection Process** — 5-phase candidate journey
✈️ **Pre-Departure Training** — Cultural orientation & skills
🤝 **Employer Partnerships** — How businesses can join

Are you a Nigerian STEM professional exploring opportunities, or an employer looking to connect with talent?`,
        created_at: new Date().toISOString()
      };
      setMessages([welcomeMessage]);
    }
  }, [isOpen]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user_${Date.now()}`,
      sender_type: 'user',
      message: inputMessage,
      created_at: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputMessage,
          sessionId,
          userEmail: null,
          userName: 'SUSTAIN Applicant',
          context: 'SUSTAIN Europe - Seefar Foundation STEM migration programme connecting Nigerian professionals to Germany and Ireland'
        })
      });

      const data = await response.json();

      const aiMessage: Message = {
        id: `ai_${Date.now()}`,
        sender_type: 'ai',
        message: data.message,
        created_at: new Date().toISOString()
      };

      setMessages(prev => [...prev, aiMessage]);

      if (!isOpen) setHasNewMessage(true);
    } catch (error) {
      console.error('Failed to send message:', error);
      const errorMessage: Message = {
        id: `error_${Date.now()}`,
        sender_type: 'ai',
        message: 'I\'m having trouble connecting right now. Please try again or visit seefar.org for direct support.',
        created_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenChat = () => {
    setIsOpen(true);
    setHasNewMessage(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const quickPrompts = [
    'Am I eligible to apply?',
    'What STEM jobs are available?',
    'How does the selection work?',
  ];

  return (
    <div
      className={cn(
        'fixed bottom-6 right-6 z-50 flex flex-col items-end transition-all duration-500',
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8',
        className
      )}
    >
      {/* Chat Window */}
      {isOpen && (
        <div className="mb-4 w-[360px] flex flex-col shadow-2xl rounded-2xl overflow-hidden border border-[#1a3a2a]/20 bg-white"
          style={{ height: '520px', boxShadow: '0 20px 60px rgba(0,60,30,0.18)' }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{
              background: 'linear-gradient(135deg, #0b3d2e 0%, #1a6644 60%, #2a8a5a 100%)',
            }}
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

          {/* Programme tag bar */}
          <div className="flex gap-1.5 px-3 py-2 bg-[#f0faf5] border-b border-emerald-100">
            {['🇳🇬 Nigeria', '🇩🇪 Germany', '🇮🇪 Ireland'].map((tag) => (
              <span
                key={tag}
                className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800"
              >
                {tag}
              </span>
            ))}
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 ml-auto">
              🇪🇺 EU Funded
            </span>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-[#f8fdfb]">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  'flex gap-2',
                  message.sender_type === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                {message.sender_type === 'ai' && (
                  <div className="flex-shrink-0 h-7 w-7 rounded-full bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] flex items-center justify-center mt-0.5 shadow">
                    <Globe className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
                <div
                  className={cn(
                    'px-3 py-2 rounded-2xl text-sm max-w-[75%] leading-relaxed',
                    message.sender_type === 'user'
                      ? 'bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] text-white rounded-tr-sm shadow'
                      : 'bg-white text-gray-800 rounded-tl-sm shadow-sm border border-emerald-100'
                  )}
                >
                  <div className="whitespace-pre-wrap text-[13px]">{message.message}</div>
                </div>
                {message.sender_type === 'user' && (
                  <div className="flex-shrink-0 h-7 w-7 rounded-full bg-gray-200 flex items-center justify-center mt-0.5">
                    <User className="h-3.5 w-3.5 text-gray-600" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2 justify-start">
                <div className="flex-shrink-0 h-7 w-7 rounded-full bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] flex items-center justify-center shadow">
                  <Globe className="h-3.5 w-3.5 text-white" />
                </div>
                <div className="bg-white border border-emerald-100 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                  </div>
                </div>
              </div>
            )}

            {/* Quick prompt chips — only show after welcome and no user messages yet */}
            {messages.length === 1 && !isLoading && (
              <div className="flex flex-col gap-1.5 pt-1">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => {
                      setInputMessage(prompt);
                    }}
                    className="text-left text-[12px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-800 transition-colors shadow-sm"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="px-3 pt-2 pb-3 bg-white border-t border-emerald-100">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ask about SUSTAIN Europe..."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={handleKeyPress}
                disabled={isLoading}
                className="flex-1 text-[13px] px-3 py-2 rounded-xl border border-emerald-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-[#f8fdfb] placeholder:text-gray-400"
              />
              <button
                onClick={handleSendMessage}
                disabled={isLoading || !inputMessage.trim()}
                className="flex-shrink-0 h-9 w-9 rounded-xl bg-gradient-to-br from-[#0b3d2e] to-[#1a6644] text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-all shadow"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="text-[10px] text-gray-400 mt-1.5 text-center">
              AI-powered · Seefar SUSTAIN Programme · Available 24/7
            </p>
          </div>
        </div>
      )}

      {/* Floating Button */}
      <button
        onClick={handleOpenChat}
        className="relative h-14 w-14 rounded-2xl flex items-center justify-center text-white shadow-2xl transition-all duration-200 hover:scale-105 active:scale-95"
        style={{
          background: 'linear-gradient(135deg, #0b3d2e 0%, #1a6644 60%, #2a8a5a 100%)',
          boxShadow: '0 8px 30px rgba(11,61,46,0.4)',
        }}
        aria-label="Open SUSTAIN chat assistant"
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <MessageCircle className="h-6 w-6" />
        )}
        {hasNewMessage && !isOpen && (
          <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
            !
          </span>
        )}
        {/* Pulse ring */}
        {!isOpen && (
          <span className="absolute inset-0 rounded-2xl ring-2 ring-emerald-400/40 animate-ping" />
        )}
      </button>
    </div>
  );
}