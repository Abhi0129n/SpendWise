import { useEffect, useRef, useState } from "react";
import { RotateCcw, Send, Sparkles } from "lucide-react";
import { extractApiError } from "../services/api";
import { sendChatMessage } from "../services/chatService";

const STARTER_PROMPTS = [
  "What abnormal spending did I do this month?",
  "Categorize: Zomato biryani order",
  "Summarize my spending this month",
];

const TOOL_BADGES = {
  get_spending_anomalies: "🔍 Checked Anomalies",
  categorize_transaction: "✨ Auto-Categorizer",
  get_monthly_summary: "📊 Monthly Summary",
};

function TypingIndicator() {
  return (
    <div className="flex items-start gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-[#10B981]/15 text-[#10B981]">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="rounded-2xl rounded-tl-sm border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-[#131C31] px-4 py-3 shadow-xs">
        <div className="flex items-center gap-1.5" aria-label="SpendWise AI is typing">
          <span className="h-2 w-2 rounded-full bg-[#10B981] animate-bounce [animation-delay:-0.25s]" />
          <span className="h-2 w-2 rounded-full bg-[#10B981] animate-bounce [animation-delay:-0.12s]" />
          <span className="h-2 w-2 rounded-full bg-[#10B981] animate-bounce" />
        </div>
      </div>
    </div>
  );
}

export default function Insights() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const handleSend = async (overrideText) => {
    const text = (typeof overrideText === "string" ? overrideText : input).trim();
    if (!text || isSending) return;

    const historyPayload = messages
      .filter((msg) => msg.role === "user" || msg.role === "assistant")
      .slice(-12)
      .map((msg) => ({ role: msg.role, content: msg.content }));

    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (typeof overrideText !== "string") {
      setInput("");
    }
    setIsSending(true);

    try {
      const res = await sendChatMessage(text, historyPayload);
      const assistantMsg = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: res?.reply || "I couldn't generate a response right now.",
        toolsUsed: Array.isArray(res?.tools_used) ? res.tools_used : [],
        modelUsed: res?.model_used || "",
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorText = extractApiError(
        err,
        "Unable to reach SpendWise AI right now. Please try again."
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: errorText,
          toolsUsed: [],
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleSend();
  };

  return (
    <div
      data-no-swipe="true"
      className="flex flex-col h-[calc(100dvh-13.5rem)] lg:h-[calc(100dvh-8.5rem)] min-h-[460px] rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] shadow-xs overflow-hidden"
    >
      {/* Minimalist Emerald / Dark-Slate Header */}
      <header className="sw-gradient-header flex items-center justify-between gap-3 px-5 py-4 text-white shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#10B981]/25 ring-1 ring-white/20 text-[#34D399]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold tracking-tight">
              SpendWise AI
            </h1>
            <p className="truncate text-xs text-white/80">
              Ask about abnormal spending, categories, or monthly summary
            </p>
          </div>
        </div>

        {messages.length > 0 ? (
          <button
            type="button"
            onClick={() => setMessages([])}
            disabled={isSending}
            aria-label="Clear chat conversation"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-50 transition-colors shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        ) : null}
      </header>

      {/* Scrollable Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-4 bg-[#F5F7FA]/60 dark:bg-[#0B1120]/40">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-2 py-6">
            <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[#10B981]/15 text-[#10B981] mb-4">
              <Sparkles className="h-7 w-7" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#16253B] dark:text-white">
              Your AI Expense Analyser
            </h2>
            <p className="mt-1 max-w-md text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              Get instant answers grounded in your real transactions, anomaly
              checks, and auto-categorization model.
            </p>

            {/* Starter Prompt Chips */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 max-w-xl">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#16253B] dark:text-slate-200 shadow-xs hover:border-[#10B981] hover:text-[#059669] dark:hover:text-[#34D399] active:scale-[0.98] transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isUser ? (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-[#10B981]/15 text-[#10B981] mt-0.5">
                      <Sparkles className="h-4 w-4" />
                    </div>
                  ) : null}

                  <div
                    className={`max-w-[85%] sm:max-w-[75%] space-y-1.5 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    {!isUser && msg.toolsUsed?.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.toolsUsed.map((tool) => (
                          <span
                            key={tool}
                            className="inline-flex items-center rounded-full border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                          >
                            {TOOL_BADGES[tool] || tool}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-xs ${
                        isUser
                          ? "rounded-tr-sm bg-[#0F172A] dark:bg-[#10B981] text-white"
                          : msg.isError
                          ? "rounded-tl-sm border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300"
                          : "rounded-tl-sm border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-[#16253B] text-[#16253B] dark:text-slate-100"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSending ? <TypingIndicator /> : null}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Bottom Sticky Input Bar */}
      <form
        onSubmit={handleFormSubmit}
        className="sticky bottom-0 shrink-0 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-3 sm:p-4"
      >
        <div className="flex items-center gap-2.5">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask SpendWise AI about your spending..."
            aria-label="Ask SpendWise AI"
            disabled={isSending}
            className="flex-1 rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-4 py-3 text-sm text-[#16253B] dark:text-white placeholder:text-[#64748B] focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            aria-label="Send message"
            className="inline-flex h-11 w-11 sm:w-auto sm:px-4 items-center justify-center gap-2 rounded-2xl bg-[#10B981] text-sm font-bold text-white shadow-sm shadow-[#10B981]/25 hover:bg-[#059669] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
}
