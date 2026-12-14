import { getCoachKey } from "./coachKey";
import type { Plan, PlanDraft, PlanStats, PlanSummary } from "./types";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      "x-coach-key": getCoachKey(),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export type LoginEvent = {
  ip: string;
  country: string;
  device: string;
  ok: number;
  created_at: string;
};

export const api = {
  me: () => request<{ owner: boolean; passwordMode: boolean }>("/me"),
  login: (password: string) =>
    request<{ key: string }>("/login", { method: "POST", body: JSON.stringify({ password }) }),
  logins: () => request<LoginEvent[]>("/logins"),
  list: () => request<PlanSummary[]>("/plans"),
  get: (id: string) => request<Plan>(`/plans/${id}`),
  create: (draft: Partial<PlanDraft>) =>
    request<Plan>("/plans", { method: "POST", body: JSON.stringify(draft) }),
  update: (id: string, draft: PlanDraft) =>
    request<Plan>(`/plans/${id}`, { method: "PUT", body: JSON.stringify(draft), keepalive: true }),
  progress: (id: string, done: string[], removed: string[] = []) =>
    request<{ done: string[] }>(`/plans/${id}/progress`, {
      method: "PUT",
      body: JSON.stringify({ done, removed }),
      keepalive: true,
    }),
  view: (id: string, visitor: string) =>
    request<{ counted: boolean }>(`/plans/${id}/view`, {
      method: "POST",
      body: JSON.stringify({ visitor }),
    }),
  stats: (id: string) => request<PlanStats>(`/plans/${id}/stats`),
  duplicate: (id: string) => request<Plan>(`/plans/${id}/duplicate`, { method: "POST" }),
  remove: (id: string) => request<{ ok: true }>(`/plans/${id}`, { method: "DELETE" }),
};
