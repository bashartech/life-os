"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, type RoadmapDraft, type RoadmapPlan, type TaskPriority } from "@/lib/api";

const priorities: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const field = "lifeos-input mt-1.5 min-h-10";

export function RoadmapPlanner() {
  const [drafts, setDrafts] = useState<RoadmapDraft[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [objective, setObjective] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [background, setBackground] = useState("");
  const [weeklyHours, setWeeklyHours] = useState("");
  const [plan, setPlan] = useState<RoadmapPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = drafts.find((draft) => draft.id === selectedId) || null;

  async function refresh(preferId?: string) {
    const result = await apiFetch<RoadmapDraft[]>("/api/ai/roadmaps");
    setDrafts(result);
    const next =
      preferId && result.some((draft) => draft.id === preferId)
        ? preferId
        : selectedId && result.some((draft) => draft.id === selectedId)
          ? selectedId
          : result[0]?.id || null;
    setSelectedId(next);
    const chosen = result.find((draft) => draft.id === next);
    setPlan(chosen?.status === "DRAFT" ? chosen.plan : null);
  }

  useEffect(() => {
    let active = true;
    void apiFetch<RoadmapDraft[]>("/api/ai/roadmaps")
      .then((result) => {
        if (!active) return;
        setDrafts(result);
        setSelectedId(result[0]?.id || null);
        setPlan(result[0]?.status === "DRAFT" ? result[0].plan : null);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load roadmap drafts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !objective.trim()) return;
    setBusy(true);
    setError("");
    try {
      const draft = await apiFetch<RoadmapDraft>("/api/ai/roadmaps/generate", {
        method: "POST",
        body: JSON.stringify({
          objective: objective.trim(),
          targetDate: targetDate || null,
          background: background || null,
          weeklyHours: weeklyHours ? Number(weeklyHours) : null,
        }),
      });
      setObjective("");
      await refresh(draft.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate a roadmap.");
    } finally {
      setBusy(false);
    }
  }

  function updatePlan(transform: (current: RoadmapPlan) => RoadmapPlan) {
    setPlan((current) => (current ? transform(current) : current));
  }

  async function saveEdits() {
    if (!selected || !plan || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch<RoadmapDraft>(`/api/ai/roadmaps/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({ plan }),
      });
      await refresh(updated.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save roadmap edits.");
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch<RoadmapDraft>(`/api/ai/roadmaps/${selected.id}/approve`, {
        method: "POST",
        body: "{}",
      });
      await refresh(updated.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not approve this roadmap.");
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch<void>(`/api/ai/roadmaps/${selected.id}`, { method: "DELETE" });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not discard this draft.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
      <header>
        <Link href="/assistant" className="text-sm text-[#4FD1FF] underline hover:text-white">
          Back to assistant
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">AI roadmap planner</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#C5CDE0]">
          Generate a draft from your goal, edit its dates and tasks, then approve it to save a real goal with milestones
          and linked tasks.
        </p>
      </header>

      <form onSubmit={generate} className="lifeos-card grid gap-4 p-5 md:grid-cols-2 md:items-end">
        <label className="text-sm font-medium text-[#E2E8F5] md:col-span-2">
          What do you want to accomplish?
          <textarea
            className={`${field} min-h-24`}
            required
            maxLength={2000}
            value={objective}
            onChange={(event) => setObjective(event.target.value)}
            placeholder="For example: Prepare for a data engineering interview"
          />
        </label>
        <label className="text-sm font-medium text-[#E2E8F5]">
          Target date (optional)
          <input className={field} type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
        </label>
        <label className="text-sm font-medium text-[#E2E8F5]">
          Available hours per week (optional)
          <input
            className={field}
            type="number"
            min={1}
            max={168}
            value={weeklyHours}
            onChange={(event) => setWeeklyHours(event.target.value)}
          />
        </label>
        <label className="text-sm font-medium text-[#E2E8F5] md:col-span-2">
          Your experience or relevant background (optional)
          <textarea
            className={field}
            maxLength={1500}
            value={background}
            onChange={(event) => setBackground(event.target.value)}
            placeholder="Current skill level, constraints, or what you already know"
          />
        </label>
        <button className="lifeos-btn-primary justify-self-start" disabled={busy || !objective.trim()}>
          {busy ? "Working…" : "Generate draft"}
        </button>
      </form>

      {error && (
        <p role="alert" className="lifeos-alert-error p-3 text-sm">
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-[#C5CDE0]">
          Loading roadmap drafts…
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[15rem_1fr]">
          <aside className="space-y-2" aria-label="Roadmap drafts">
            {drafts.map((draft) => (
              <button
                key={draft.id}
                type="button"
                onClick={() => {
                  setSelectedId(draft.id);
                  setPlan(draft.status === "DRAFT" ? structuredClone(draft.plan) : null);
                }}
                aria-pressed={draft.id === selectedId}
                className={`w-full rounded-xl border p-3 text-left text-sm transition-colors ${
                  draft.id === selectedId
                    ? "border-[#246BFD]/50 bg-[#246BFD]/20 text-white"
                    : "border-white/10 bg-[#0F131C] text-[#C5CDE0] hover:border-white/25 hover:text-white"
                }`}
              >
                <span className="block font-medium">{draft.title}</span>
                <span className="mt-1 block text-xs text-[#8F9BB3]">
                  {draft.status === "DRAFT" ? "Draft" : "Approved"}
                </span>
              </button>
            ))}
            {!drafts.length && <p className="text-sm text-[#8F9BB3]">Your roadmap drafts will appear here.</p>}
          </aside>

          <section className="min-w-0 space-y-4">
            {selected?.status === "APPROVED" && (
              <div className="lifeos-alert-success p-4 text-sm">
                Roadmap approved and saved as a LifeOS goal with its milestones and linked tasks.{" "}
                {selected.approvedGoalId && (
                  <Link className="ml-1 font-semibold text-white underline" href={`/goals/${selected.approvedGoalId}`}>
                    Open goal
                  </Link>
                )}
              </div>
            )}

            {selected?.status === "DRAFT" && plan && (
              <>
                <div className="lifeos-card space-y-4 p-5">
                  <label className="block text-sm font-medium text-[#E2E8F5]">
                    Goal title
                    <input
                      className={field}
                      maxLength={200}
                      value={plan.goal.title}
                      onChange={(event) =>
                        updatePlan((current) => ({ ...current, goal: { ...current.goal, title: event.target.value } }))
                      }
                    />
                  </label>
                  <label className="block text-sm font-medium text-[#E2E8F5]">
                    Goal description
                    <textarea
                      className={field}
                      maxLength={5000}
                      value={plan.goal.description || ""}
                      onChange={(event) =>
                        updatePlan((current) => ({
                          ...current,
                          goal: { ...current.goal, description: event.target.value || null },
                        }))
                      }
                    />
                  </label>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block text-sm font-medium text-[#E2E8F5]">
                      Goal target date
                      <input
                        className={field}
                        type="date"
                        value={plan.goal.targetDate || ""}
                        onChange={(event) =>
                          updatePlan((current) => ({
                            ...current,
                            goal: { ...current.goal, targetDate: event.target.value || null },
                          }))
                        }
                      />
                    </label>
                    <label className="block text-sm font-medium text-[#E2E8F5]">
                      Available hours per week
                      <input
                        className={field}
                        type="number"
                        min={1}
                        max={168}
                        value={plan.availableHoursPerWeek ?? ""}
                        onChange={(event) =>
                          updatePlan((current) => ({
                            ...current,
                            availableHoursPerWeek: event.target.value ? Number(event.target.value) : null,
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>

                {plan.milestones.map((milestone, milestoneIndex) => (
                  <article key={`${milestoneIndex}-${milestone.title}`} className="lifeos-card space-y-3 p-5">
                    <h2 className="font-semibold text-white">Milestone {milestoneIndex + 1}</h2>
                    <label className="block text-sm font-medium text-[#E2E8F5]">
                      Title
                      <input
                        className={field}
                        maxLength={200}
                        value={milestone.title}
                        onChange={(event) =>
                          updatePlan((current) => ({
                            ...current,
                            milestones: current.milestones.map((item, index) =>
                              index === milestoneIndex ? { ...item, title: event.target.value } : item,
                            ),
                          }))
                        }
                      />
                    </label>
                    <label className="block text-sm font-medium text-[#E2E8F5]">
                      Description
                      <textarea
                        className={field}
                        maxLength={5000}
                        value={milestone.description || ""}
                        onChange={(event) =>
                          updatePlan((current) => ({
                            ...current,
                            milestones: current.milestones.map((item, index) =>
                              index === milestoneIndex ? { ...item, description: event.target.value || null } : item,
                            ),
                          }))
                        }
                      />
                    </label>
                    <label className="block text-sm font-medium text-[#E2E8F5]">
                      Due date
                      <input
                        className={field}
                        type="date"
                        value={milestone.dueDate || ""}
                        onChange={(event) =>
                          updatePlan((current) => ({
                            ...current,
                            milestones: current.milestones.map((item, index) =>
                              index === milestoneIndex ? { ...item, dueDate: event.target.value || null } : item,
                            ),
                          }))
                        }
                      />
                    </label>
                    <div className="space-y-3">
                      {milestone.tasks.map((task, taskIndex) => (
                        <div
                          key={`${taskIndex}-${task.title}`}
                          className="grid gap-2.5 rounded-xl border border-white/10 bg-[#090C12] p-3.5 md:grid-cols-2"
                        >
                          <label className="text-xs font-medium text-[#C5CDE0]">
                            Task title
                            <input
                              className={field}
                              maxLength={200}
                              value={task.title}
                              onChange={(event) =>
                                updatePlan((current) => ({
                                  ...current,
                                  milestones: current.milestones.map((item, index) =>
                                    index === milestoneIndex
                                      ? {
                                          ...item,
                                          tasks: item.tasks.map((entry, ti) =>
                                            ti === taskIndex ? { ...entry, title: event.target.value } : entry,
                                          ),
                                        }
                                      : item,
                                  ),
                                }))
                              }
                            />
                          </label>
                          <label className="text-xs font-medium text-[#C5CDE0]">
                            Priority
                            <select
                              className={field}
                              value={task.priority}
                              onChange={(event) =>
                                updatePlan((current) => ({
                                  ...current,
                                  milestones: current.milestones.map((item, index) =>
                                    index === milestoneIndex
                                      ? {
                                          ...item,
                                          tasks: item.tasks.map((entry, ti) =>
                                            ti === taskIndex
                                              ? { ...entry, priority: event.target.value as TaskPriority }
                                              : entry,
                                          ),
                                        }
                                      : item,
                                  ),
                                }))
                              }
                            >
                              {priorities.map((priority) => (
                                <option key={priority}>{priority}</option>
                              ))}
                            </select>
                          </label>
                          <label className="text-xs font-medium text-[#C5CDE0]">
                            Description
                            <textarea
                              className={field}
                              maxLength={5000}
                              value={task.description || ""}
                              onChange={(event) =>
                                updatePlan((current) => ({
                                  ...current,
                                  milestones: current.milestones.map((item, index) =>
                                    index === milestoneIndex
                                      ? {
                                          ...item,
                                          tasks: item.tasks.map((entry, ti) =>
                                            ti === taskIndex
                                              ? { ...entry, description: event.target.value || null }
                                              : entry,
                                          ),
                                        }
                                      : item,
                                  ),
                                }))
                              }
                            />
                          </label>
                          <label className="text-xs font-medium text-[#C5CDE0]">
                            Due date and time
                            <input
                              className={field}
                              type="datetime-local"
                              value={task.dueAt ? task.dueAt.slice(0, 16) : ""}
                              onChange={(event) =>
                                updatePlan((current) => ({
                                  ...current,
                                  milestones: current.milestones.map((item, index) =>
                                    index === milestoneIndex
                                      ? {
                                          ...item,
                                          tasks: item.tasks.map((entry, ti) =>
                                            ti === taskIndex
                                              ? {
                                                  ...entry,
                                                  dueAt: event.target.value
                                                    ? new Date(event.target.value).toISOString()
                                                    : null,
                                                }
                                              : entry,
                                          ),
                                        }
                                      : item,
                                  ),
                                }))
                              }
                            />
                          </label>
                          <label className="text-xs font-medium text-[#C5CDE0]">
                            Estimated minutes
                            <input
                              className={field}
                              type="number"
                              min={1}
                              max={1440}
                              value={task.estimatedMinutes ?? ""}
                              onChange={(event) =>
                                updatePlan((current) => ({
                                  ...current,
                                  milestones: current.milestones.map((item, index) =>
                                    index === milestoneIndex
                                      ? {
                                          ...item,
                                          tasks: item.tasks.map((entry, ti) =>
                                            ti === taskIndex
                                              ? {
                                                  ...entry,
                                                  estimatedMinutes: event.target.value
                                                    ? Number(event.target.value)
                                                    : null,
                                                }
                                              : entry,
                                          ),
                                        }
                                      : item,
                                  ),
                                }))
                              }
                            />
                          </label>
                          <label className="text-xs font-medium text-[#C5CDE0] md:col-span-2">
                            Depends on earlier tasks (comma separated)
                            <input
                              className={field}
                              value={task.dependsOn.join(", ")}
                              onChange={(event) =>
                                updatePlan((current) => ({
                                  ...current,
                                  milestones: current.milestones.map((item, index) =>
                                    index === milestoneIndex
                                      ? {
                                          ...item,
                                          tasks: item.tasks.map((entry, ti) =>
                                            ti === taskIndex
                                              ? {
                                                  ...entry,
                                                  dependsOn: event.target.value
                                                    .split(",")
                                                    .map((title) => title.trim())
                                                    .filter(Boolean),
                                                }
                                              : entry,
                                          ),
                                        }
                                      : item,
                                  ),
                                }))
                              }
                            />
                          </label>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}

                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void saveEdits()} className="lifeos-btn-secondary">
                    Save edits
                  </button>
                  <button type="button" disabled={busy} onClick={() => void approve()} className="lifeos-btn-success px-4 py-2 text-sm">
                    Approve &amp; create goal, milestones and tasks
                  </button>
                  <button type="button" disabled={busy} onClick={() => void discard()} className="lifeos-btn-danger px-4 py-2 text-sm">
                    Discard draft
                  </button>
                </div>
              </>
            )}

            {!selected && <p className="lifeos-card p-4 text-sm text-[#8F9BB3]">Generate a roadmap draft to review it here.</p>}
          </section>
        </div>
      )}
    </main>
  );
}
