import type {
  ProgressState,
  SessionResponse,
  SyncResponse
} from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE ?? "/api").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  payload?: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

async function request<T>(
  path: string,
  init: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init.headers ?? {})
    }
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      (payload as { error?: string } | null)?.error ?? `请求失败（${response.status}）`,
      response.status,
      payload
    );
  }
  return payload as T;
}

export async function authenticate(code: string): Promise<SessionResponse> {
  return request<SessionResponse>("/session", {
    method: "POST",
    body: JSON.stringify({ code })
  });
}

export async function syncProgress(
  code: string,
  progress: ProgressState,
  baseSha: string | null
): Promise<SyncResponse> {
  return request<SyncResponse>("/sync", {
    method: "POST",
    body: JSON.stringify({ code, progress, baseSha })
  });
}

export function conflictSession(payload: unknown): {
  progress: ProgressState;
  sha: string | null;
} | null {
  if (!payload || typeof payload !== "object") return null;
  const candidate = payload as {
    progress?: ProgressState;
    sha?: string | null;
  };
  if (!candidate.progress || typeof candidate.progress !== "object") return null;
  return { progress: candidate.progress, sha: candidate.sha ?? null };
}
