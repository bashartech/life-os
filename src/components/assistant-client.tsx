"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { apiFetch, type AiConversation, type AiConversationSummary } from "@/lib/api";
import { formatAssistantMessage } from "@/lib/assistant-format";

export function AssistantClient() {
  const [items, setItems] = useState<AiConversationSummary[]>([]);
  const [conversation, setConversation] = useState<AiConversation | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [reviewingProposal, setReviewingProposal] = useState(false);
  const [error, setError] = useState("");
  const messagesEnd = useRef<HTMLDivElement>(null);

  const refreshList = useCallback(async () => {
    const conversations = await apiFetch<AiConversationSummary[]>("/api/ai/conversations");
    setItems(conversations);
    return conversations;
  }, []);

  const openConversation = useCallback(async (id: string) => {
    setError("");
    setConversation(await apiFetch<AiConversation>(`/api/ai/conversations/${id}`));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const conversations = await refreshList();
        if (active && conversations.length) await openConversation(conversations[0].id);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load conversations.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshList, openConversation]);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [conversation?.messages.length, sending]);

  async function newConversation() {
    setError("");
    try {
      const created = await apiFetch<AiConversationSummary>("/api/ai/conversations", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setItems((current) => [created, ...current]);
      setConversation({ ...created, messages: [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create a conversation.");
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = message.trim();
    if (!content || sending) return;
    setSending(true);
    setError("");
    try {
      let activeConversation = conversation;
      if (!activeConversation) {
        const created = await apiFetch<AiConversationSummary>("/api/ai/conversations", {
          method: "POST",
          body: JSON.stringify({}),
        });
        activeConversation = { ...created, messages: [] };
        setItems((current) => [created, ...current]);
      }
      const result = await apiFetch<AiConversation>(`/assistant/conversations/${activeConversation.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      setConversation(result);
      setMessage("");
      await refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The assistant could not respond. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function reviewProposal(messageId: string, decision: "APPROVED" | "DISMISSED") {
    if (!conversation || reviewingProposal) return;
    setReviewingProposal(true);
    setError("");
    try {
      const updated = await apiFetch<AiConversation>(
        `/api/ai/conversations/${conversation.id}/messages/${messageId}/decision`,
        { method: "PATCH", body: JSON.stringify({ decision }) },
      );
      setConversation(updated);
      await refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your proposal decision.");
    } finally {
      setReviewingProposal(false);
    }
  }

  return (
    <section
      className="lifeos-card mx-auto flex h-[calc(100dvh-12rem)] min-h-[32rem] max-w-6xl flex-col overflow-hidden md:flex-row"
      aria-label="AI Assistant"
    >
      <aside
        className="flex max-h-52 w-full shrink-0 flex-col border-b border-white/10 bg-[#0B0D12] md:max-h-none md:w-72 md:border-b-0 md:border-r"
        aria-label="Conversations"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 p-4">
          <h1 className="font-semibold text-white">AI Assistant</h1>
          <div className="flex items-center gap-2">
            <Link href="/assistant/roadmaps" className="lifeos-btn-secondary px-2.5 py-1.5 text-xs">
              Roadmap planner
            </Link>
            <button type="button" onClick={newConversation} className="lifeos-btn-primary px-3 py-1.5 text-xs">
              New chat
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-2" aria-label="Saved conversations">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void openConversation(item.id)}
              aria-current={conversation?.id === item.id ? "true" : undefined}
              className={`mb-1 block min-h-11 w-full rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                conversation?.id === item.id
                  ? "border border-[#246BFD]/45 bg-[#246BFD]/20 text-white"
                  : "border border-transparent text-[#C5CDE0] hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="line-clamp-2">{item.title}</span>
            </button>
          ))}
          {!loading && items.length === 0 && (
            <p className="px-3 py-4 text-sm text-[#8F9BB3]">Your chats will appear here.</p>
          )}
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#0F131C]">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6" aria-live="polite" aria-label="Conversation messages">
          {loading && (
            <p role="status" className="text-sm text-[#8F9BB3]">
              Loading conversations…
            </p>
          )}
          {!loading && !conversation?.messages.length && (
            <div className="mx-auto mt-12 max-w-lg text-center">
              <h2 className="text-xl font-semibold text-white">What would you like help with?</h2>
              <p className="mt-2 text-sm leading-6 text-[#C5CDE0]">
                Ask about your tasks, goals, calendar, or reminders. Review supported task actions and approve them
                before they are saved.
              </p>
            </div>
          )}
          {conversation?.messages.map((item) => (
            <article
              key={item.id}
              className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                item.role === "USER"
                  ? "ml-auto bg-[#246BFD] text-white"
                  : "mr-auto border border-white/10 bg-[#151B28] text-[#E5EAF5]"
              }`}
            >
              <div className="mb-1 text-xs font-semibold opacity-80">
                {item.role === "USER" ? "You" : item.type === "PROPOSAL" ? "Assistant · Proposal" : "LifeOS Assistant"}
              </div>
              {item.role === "ASSISTANT" ? formatAssistantMessage(item.content) : item.content}
              {item.type === "PROPOSAL" && (
                <div className="mt-3 border-t border-white/10 pt-2.5 text-xs">
                  {item.approvalStatus === "PENDING" ? (
                    <>
                      <p className="mb-2 text-[#C5CDE0]">
                        {item.actionType === "COMPLETE_TASK"
                          ? "Approving will mark the named task as completed."
                          : item.actionType === "CREATE_TASK"
                            ? "Approving will create this task in your task list."
                            : item.actionType === "UPDATE_TASK"
                              ? "Approving will apply only the listed changes to this task."
                              : item.actionType === "DELETE_TASK"
                                ? "Approving will delete the named task. Recurring series follow their existing cancellation rules."
                                : "Your choice is saved with this chat only. It will not change tasks, goals, or calendar data."}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={reviewingProposal}
                          onClick={() => void reviewProposal(item.id, "APPROVED")}
                          className={`min-h-9 rounded-lg px-3 font-medium text-white disabled:opacity-50 ${
                            item.actionType === "DELETE_TASK"
                              ? "lifeos-btn-danger"
                              : "lifeos-btn-success"
                          }`}
                        >
                          {item.actionType === "COMPLETE_TASK"
                            ? "Approve & complete task"
                            : item.actionType === "CREATE_TASK"
                              ? "Approve & create task"
                              : item.actionType === "UPDATE_TASK"
                                ? "Approve & update task"
                                : item.actionType === "DELETE_TASK"
                                  ? "Approve & delete task"
                                  : "Approve proposal"}
                        </button>
                        <button
                          type="button"
                          disabled={reviewingProposal}
                          onClick={() => void reviewProposal(item.id, "DISMISSED")}
                          className="lifeos-btn-secondary min-h-9 px-3 text-xs"
                        >
                          Dismiss
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="font-medium text-[#BAE6FD]">
                      {item.approvalStatus === "APPROVED"
                        ? item.actionType === "COMPLETE_TASK"
                          ? "Approved · task marked completed"
                          : item.actionType === "CREATE_TASK"
                            ? "Approved · task created"
                            : item.actionType === "UPDATE_TASK"
                              ? "Approved · task updated"
                              : item.actionType === "DELETE_TASK"
                                ? "Approved · task deleted"
                                : "Approved in chat · no LifeOS data changed"
                        : "Dismissed · no task changes were made"}
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
          {sending && (
            <p role="status" className="text-sm text-[#8F9BB3]">
              LifeOS is thinking…
            </p>
          )}
          <div ref={messagesEnd} />
        </div>

        {error && (
          <div role="alert" className="lifeos-alert-error mx-4 mb-2 p-3 text-sm">
            {error}
          </div>
        )}
        <form onSubmit={send} className="border-t border-white/10 bg-[#0B0D12] p-3 md:p-4">
          <label htmlFor="assistant-message" className="sr-only">
            Message the LifeOS assistant
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id="assistant-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={6000}
              rows={2}
              placeholder="Ask about your LifeOS…"
              className="lifeos-input min-h-12 flex-1 resize-y"
            />
            <button
              type="submit"
              disabled={sending || !message.trim()}
              className="lifeos-btn-primary min-h-12 px-5 font-semibold disabled:cursor-not-allowed"
            >
              Send
            </button>
          </div>
          <p className="mt-2 text-xs text-[#8F9BB3]">
            AI replies can be inaccurate. Review suggestions before acting on them.
          </p>
        </form>
      </div>
    </section>
  );
}
