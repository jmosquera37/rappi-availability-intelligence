"use client";

import { useMemo, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Activity, AlertCircle, Bot, LoaderCircle, Send, Sparkles, Square } from "lucide-react";
import type { SelectedDateRange } from "@/lib/chat/analytics-tools";

const SUGGESTED_QUESTIONS = [
  "¿Cuál es el valor promedio del periodo?",
  "¿Qué día tuvo el promedio más alto?",
  "¿Cuál fue el valor máximo registrado?",
  "¿Cuáles fueron los intervalos más largos sin datos?",
  "¿Cómo evolucionó el indicador el 6 de febrero?",
];

const MAX_INPUT_LENGTH = 1_800;

async function chatFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.ok) return response;

  const payload = await response.clone().json().catch(() => null) as { error?: unknown } | null;
  const errorMessage = payload && typeof payload.error === "string"
    ? payload.error
    : "No se pudo conectar con el asistente. Inténtalo de nuevo.";
  throw new Error(errorMessage);
}

function formatError(message: string): string {
  if (/429|cuota|límite de uso/i.test(message)) {
    return "El asistente alcanzó el límite de uso de Gemini. Espera un momento e inténtalo de nuevo.";
  }
  if (/failed to fetch|network|fetch/i.test(message)) {
    return "No fue posible conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";
  }
  return message;
}

export default function AvailabilityChat({
  range,
  enabled,
}: {
  range: SelectedDateRange;
  enabled: boolean;
}) {
  const [input, setInput] = useState("");
  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/chat",
    fetch: chatFetch,
    prepareSendMessagesRequest: ({ messages, body }) => ({
      body: {
        ...body,
        messages: messages.slice(-8),
      },
    }),
  }), []);
  const { messages, sendMessage, status, error, stop } = useChat({ transport });
  const isGenerating = status === "submitted" || status === "streaming";
  const errorMessage = error ? formatError(error.message) : null;

  function submit(question: string) {
    const text = question.trim();
    if (!text || text.length > MAX_INPUT_LENGTH || !enabled || isGenerating) return;
    sendMessage({ text }, { body: { range } });
    setInput("");
  }

  return (
    <section aria-labelledby="assistant-title" className="panel mb-6 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[#233041] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#ff441f]/30 bg-[#ff441f]/10 text-[#ff8a72]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 id="assistant-title" className="text-base font-semibold text-white">Analista de disponibilidad</h2>
            <p className="mt-1 text-xs text-slate-400">
              Gemini · Rango activo: {range.fromDate || "—"} a {range.toDate || "—"} · America/Bogota
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#2a3a4f] bg-[#0f151d] px-3 py-1.5 text-xs text-slate-300">
          <Activity className="h-3.5 w-3.5 text-emerald-300" />
          Respuestas basadas en datos del dashboard
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <div aria-live="polite" aria-relevant="additions text" className="max-h-[420px] min-h-[220px] space-y-4 overflow-y-auto rounded-xl border border-[#233041] bg-[#0f151d] p-4">
          {messages.length === 0 ? (
            <div className="flex min-h-[180px] flex-col justify-center">
              <div className="mx-auto max-w-lg text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#2a3a4f] bg-[#182231] text-[#ff8a72]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-200">Pregunta sobre las observaciones del periodo</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">El asistente consulta estadísticas determinísticas. No infiere tiendas, unidades ni causas de los intervalos.</p>
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => submit(question)}
                    disabled={!enabled || isGenerating}
                    className="rounded-full border border-[#2a3a4f] bg-[#141c26] px-3 py-2 text-left text-xs text-slate-300 transition hover:border-[#ff441f]/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const text = message.parts
                .filter((part) => part.type === "text")
                .map((part) => part.text)
                .join("");
              if (!text) return null;
              const isUser = message.role === "user";
              return (
                <div key={message.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${isUser ? "rounded-br-md bg-[#ff441f] text-white" : "rounded-bl-md border border-[#263548] bg-[#151e29] text-slate-200"}`}>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.1em] opacity-70">{isUser ? "Tú" : "Analista"}</p>
                    <p className="whitespace-pre-wrap break-words">{text}</p>
                  </div>
                </div>
              );
            })
          )}

          {isGenerating && (
            <div className="flex items-center gap-2 text-xs text-slate-400" role="status">
              <LoaderCircle className="h-4 w-4 animate-spin text-[#ff8a72]" />
              {status === "submitted" ? "Consultando las estadísticas…" : "Preparando la respuesta…"}
            </div>
          )}
          {errorMessage && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{errorMessage}</p>
            </div>
          )}
        </div>

        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit(input);
          }}
        >
          <label className="sr-only" htmlFor="availability-chat-input">Escribe una pregunta sobre la métrica</label>
          <textarea
            id="availability-chat-input"
            className="input min-h-[44px] resize-y"
            value={input}
            onChange={(event) => setInput(event.target.value.slice(0, MAX_INPUT_LENGTH))}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit(input);
              }
            }}
            placeholder={enabled ? "Escribe tu pregunta… (Enter para enviar)" : "El chat se habilita cuando carguen las métricas."}
            maxLength={MAX_INPUT_LENGTH}
            rows={2}
            disabled={!enabled || isGenerating}
          />
          {isGenerating ? (
            <button type="button" className="btn-secondary h-11 shrink-0 px-3" onClick={() => void stop()} aria-label="Detener respuesta">
              <Square className="h-4 w-4 fill-current" />
              <span className="hidden sm:inline">Detener</span>
            </button>
          ) : (
            <button type="submit" className="btn-primary h-11 shrink-0 px-3 sm:px-4" disabled={!enabled || !input.trim()}>
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          )}
        </form>
        <p className="mt-2 text-[11px] text-slate-500">Máximo {MAX_INPUT_LENGTH.toLocaleString("es-CO")} caracteres. La conversación no envía el CSV al modelo.</p>
      </div>
    </section>
  );
}
