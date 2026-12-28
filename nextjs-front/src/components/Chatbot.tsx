'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { errMsg, post } from '@/lib/api';
import { useUiStore } from '@/lib/store';
import type { ChatResponse, ChatSource } from '@/lib/types';

interface Msg {
  role: 'me' | 'bot';
  text: string;
  sources?: ChatSource[];
}

/** Chatbot panel (title "챗봇") + floating button, visible to logged-in customers only. */
export default function Chatbot() {
  const open = useUiStore((s) => s.chatOpen);
  const unread = useUiStore((s) => s.chatUnread);
  const toggleChat = useUiStore((s) => s.toggleChat);
  const closeChat = useUiStore((s) => s.closeChat);
  const markChatRead = useUiStore((s) => s.markChatRead);

  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'bot', text: '안녕하세요. 상품·재고·주문을 물어보세요.' }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) markChatRead();
  }, [open, markChatRead]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, loading, open]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput('');
    setMsgs((m) => [...m, { role: 'me', text: q }]);
    setLoading(true);
    try {
      const res = await post<ChatResponse>('/chat', { message: q });
      setMsgs((m) => [...m, { role: 'bot', text: res.answer, sources: res.sources }]);
    } catch (err) {
      setMsgs((m) => [...m, { role: 'bot', text: errMsg(err) }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className={'chat' + (open ? ' open' : '')}>
        <h3>
          챗봇
          <button type="button" className="chat-close" onClick={closeChat} aria-label="챗봇 닫기">
            ×
          </button>
        </h3>
        <div className="msgs" id="msgs" ref={listRef}>
          {msgs.map((m, i) => (
            <p key={i}>
              <b>{m.role === 'me' ? '나' : '챗봇'}:</b> {m.text}
              {m.sources && m.sources.length > 0 ? (
                <span className="chat-src">
                  출처: {m.sources.map((s) => `${s.title}${s.section ? ' > ' + s.section : ''}`).join(', ')}
                </span>
              ) : null}
            </p>
          ))}
          {loading ? <p className="chat-loading">챗봇이 답변을 준비하고 있어요...</p> : null}
        </div>
        <form onSubmit={send}>
          <input
            id="q"
            placeholder="예: LED 재고"
            aria-label="챗봇 질문"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button className="act" disabled={loading}>
            전송
          </button>
        </form>
      </div>
      <button
        id="chatFab"
        className="fab"
        type="button"
        title="챗봇"
        aria-label="챗봇"
        onClick={toggleChat}
        style={{ display: 'flex' }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        {unread > 0 ? <span className="chat-badge fab-badge">{unread}</span> : null}
      </button>
    </>
  );
}
