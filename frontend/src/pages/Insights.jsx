import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { useVoiceInput } from "../hooks/useVoiceInput";
import { extractApiError } from "../services/api";
import { sendChatMessage } from "../services/chatService";

const STARTER_PROMPTS = [
  "Spent 250 on Swiggy lunch",
  "Show my monthly spending",
  "How much budget do I have left?",
  "What abnormal spending did I do this month?",
  "Categorize: Zomato biryani order",
  "Summarize my spending this month",
];

const TOOL_BADGES = {
  add_transaction: "✅ Added Transaction",
  get_spending_anomalies: "🔍 Checked Anomalies",
  categorize_transaction: "✨ Auto-Categorizer",
  get_monthly_summary: "📊 Monthly Summary",
};

const INITIAL_ASSISTANT_MESSAGE = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm **SpendWise AI**. Ask about your monthly spending, check unusual spikes, or log transactions naturally like *\"Spent 250 on Swiggy lunch\"*.",
  toolsUsed: [],
};

const MARKDOWN_COMPONENTS = {
  p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-2 last:mb-0 list-disc pl-5 space-y-1">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 last:mb-0 list-decimal pl-5 space-y-1">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  h1: ({ children }) => (
    <h3 className="mb-1.5 mt-2 first:mt-0 text-sm sm:text-base font-bold">{children}</h3>
  ),
  h2: ({ children }) => (
    <h4 className="mb-1.5 mt-2 first:mt-0 text-sm font-bold">{children}</h4>
  ),
  h3: ({ children }) => (
    <h5 className="mb-1 mt-1.5 first:mt-0 text-xs sm:text-sm font-bold">{children}</h5>
  ),
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  code: ({ children }) => (
    <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[12px] font-mono text-[#059669] dark:text-[#34D399]">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-xl bg-slate-100 dark:bg-slate-900 p-2.5 text-xs">
      {children}
    </pre>
  ),
};

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-1 py-1">
      <span className="h-2 w-2 rounded-full bg-[#10B981] animate-bounce [animation-delay:-0.25s]" />
      <span className="h-2 w-2 rounded-full bg-[#10B981] animate-bounce [animation-delay:-0.12s]" />
      <span className="h-2 w-2 rounded-full bg-[#10B981] animate-bounce" />
    </div>
  );
}

export default function Insights() {
  const [messages, setMessages] = useState([INITIAL_ASSISTANT_MESSAGE]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [voiceUnsupportedNote, setVoiceUnsupportedNote] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const voicePrefixRef = useRef("");

  const handleFinalVoice = useCallback((spokenText) => {
    const cleaned = String(spokenText || "").trim();
    if (!cleaned) return;
    const prefix = voicePrefixRef.current.trim();
    const combined = prefix ? `${prefix} ${cleaned}` : cleaned;
    setInput(combined);
    inputRef.current?.focus();
  }, []);

  const {
    isSupported: isVoiceSupported,
    isListening,
    transcript: liveTranscript,
    error: voiceError,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoiceInput({
    lang: "en-IN",
    onFinalTranscript: handleFinalVoice,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  const handleToggleVoice = () => {
    if (!isVoiceSupported) {
      setVoiceUnsupportedNote(true);
      return;
    }
    if (isListening) {
      stopListening();
      return;
    }
    voicePrefixRef.current = input;
    resetTranscript();
    startListening();
  };

  const handleSend = async (overrideText) => {
    const text = (typeof overrideText === "string" ? overrideText : input).trim();
    if (!text || isSending) return;

    if (isListening) {
      stopListening();
    }

    setError("");
    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
      toolsUsed: [],
    };

    const historyPayload = messages
      .filter((m) => m.id !== "welcome")
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    if (typeof overrideText !== "string") {
      setInput("");
    }
    setIsSending(true);

    try {
      const res = await sendChatMessage(text, historyPayload);
      const toolsUsed = Array.isArray(res?.tools_used) ? res.tools_used : [];
      const assistantMsg = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: res?.reply || "I couldn't generate a response right now.",
        toolsUsed,
        modelUsed: res?.model_used || "",
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (toolsUsed.includes("add_transaction")) {
        window.dispatchEvent(new Event("spendwise:transactions-updated"));
      }
    } catch (err) {
      setError(extractApiError(err, "Unable to reach SpendWise AI right now."));
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClearChat = () => {
    if (isSending) return;
    if (isListening) stopListening();
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    setError("");
  };

  const showStarterChips = messages.length <= 2;

  return (
    <div className="mx-auto flex h-[calc(100dvh-9.25rem)] lg:h-[calc(100dvh-7.5rem)] w-full max-w-3xl flex-col">
      {/* Compact Chat Header */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-[#16253B] dark:text-white leading-tight truncate">
              SpendWise AI
            </h1>
            <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-slate-400 truncate">
              Log expenses naturally, check budgets &amp; analyse spending
            </p>
          </div>
        </div>

        {messages.length > 1 ? (
          <button
            type="button"
            onClick={handleClearChat}
            disabled={isSending}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-2.5 py-1.5 text-xs font-semibold text-[#64748B] hover:text-[#16253B] dark:hover:text-white disabled:opacity-50 transition-colors"
            title="Start a new chat"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>New chat</span>
          </button>
        ) : null}
      </header>

      {/* Scrollable Message Thread */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isUser ? "items-end" : "items-start"
              }`}
            >
              {!isUser && Array.isArray(msg.toolsUsed) && msg.toolsUsed.length > 0 ? (
                <div className="mb-1.5 flex flex-wrap gap-1.5">
                  {msg.toolsUsed.map((tool) => {
                    const isAdded = tool === "add_transaction";
                    return (
                      <span
                        key={tool}
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isAdded
                            ? "bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]"
                            : "bg-slate-200/70 dark:bg-slate-800 text-[#475569] dark:text-slate-300"
                        }`}
                      >
                        {TOOL_BADGES[tool] || tool}
                      </span>
                    );
                  })}
                </div>
              ) : null}

              <div
                className={`max-w-[88%] sm:max-w-[82%] break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isUser
                    ? "bg-[#10B981] text-white rounded-br-sm shadow-xs"
                    : "bg-white dark:bg-[#131C31] text-[#16253B] dark:text-slate-100 rounded-bl-sm border border-slate-200/80 dark:border-slate-800 shadow-2xs"
                }`}
              >
                {isUser ? (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <ReactMarkdown components={MARKDOWN_COMPONENTS}>
                    {msg.content}
                  </ReactMarkdown>
                )}
              </div>
            </div>
          );
        })}

        {isSending ? (
          <div className="flex items-start">
            <div className="rounded-2xl rounded-bl-sm border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] px-4 py-2.5 shadow-2xs">
              <TypingIndicator />
            </div>
          </div>
        ) : null}

        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Anchored Area: Starter Chips + Voice/Error Status + Composer */}
      <div className="shrink-0 pt-2 space-y-2">
        {showStarterChips ? (
          <div
            aria-label="Suggested prompts"
            className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap"
          >
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSending}
                onClick={() => handleSend(prompt)}
                className="shrink-0 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-1.5 text-xs font-medium text-[#16253B] dark:text-slate-200 hover:border-[#10B981] hover:text-[#059669] dark:hover:text-[#34D399] transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        ) : null}

        {isListening ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E53935]/25 bg-[#E53935]/10 px-3 py-1.5 text-xs font-semibold text-[#E53935]">
            <span className="flex items-center gap-2 truncate">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#E53935] animate-ping" />
              {liveTranscript
                ? `Listening: "${liveTranscript}"`
                : "Listening (en-IN)... speak now"}
            </span>
            <button
              type="button"
              onClick={stopListening}
              className="shrink-0 underline"
            >
              Stop
            </button>
          </div>
        ) : null}

        {voiceError || voiceUnsupportedNote ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {voiceError ||
                "Voice input is not supported in this browser. You can type your message directly."}
            </span>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#E53935]/30 bg-[#E53935]/10 px-3 py-1.5 text-xs font-medium text-[#E53935]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-end gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-2 shadow-sm focus-within:border-[#10B981] focus-within:ring-2 focus-within:ring-[#10B981]/20"
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            placeholder="Message SpendWise AI (e.g. Spent 250 on Swiggy lunch)..."
            className="max-h-28 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-[#16253B] dark:text-white placeholder:text-[#64748B] focus:outline-none disabled:opacity-60"
          />

          <button
            type="button"
            onClick={handleToggleVoice}
            disabled={isSending || !isVoiceSupported}
            aria-label={
              !isVoiceSupported
                ? "Voice input not supported in this browser"
                : isListening
                ? "Stop voice recording"
                : "Start voice recording"
            }
            title={
              !isVoiceSupported
                ? "Voice input not supported in this browser"
                : isListening
                ? "Listening... click to stop"
                : "Speak transaction or question (en-IN)"
            }
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all ${
              !isVoiceSupported
                ? "bg-slate-100 dark:bg-slate-800/60 text-slate-400 cursor-not-allowed"
                : isListening
                ? "bg-[#E53935] text-white animate-pulse shadow-xs"
                : "bg-[#F5F7FA] dark:bg-slate-800 text-[#64748B] hover:bg-[#10B981]/15 hover:text-[#10B981]"
            }`}
          >
            {isListening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <button
            type="submit"
            disabled={isSending || !input.trim()}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-xs hover:bg-[#059669] active:scale-95 disabled:opacity-45 transition-all"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
