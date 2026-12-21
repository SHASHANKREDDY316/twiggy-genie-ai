const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const bearer = localStorage.getItem("tg_eval_bearer");
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (bearer && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${bearer}`);
  }

  const res = await fetch(apiUrl(path), {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      data.error || "API_ERROR",
      data.message || `Request failed (${res.status})`,
      data.details,
    );
  }
  return data as T;
}

export interface StreamCallbacks {
  onSession?: (sessionId: string) => void;
  onToolStart?: (data: {
    toolName: string;
    label: string;
    inputSummary: Record<string, unknown>;
  }) => void;
  onToolResult?: (data: {
    toolName: string;
    inputSummary: Record<string, unknown>;
    status: "success" | "error";
    durationMs: number;
    resultSummary: string;
  }) => void;
  onTextDelta?: (delta: string) => void;
  onDone?: (result: Record<string, unknown>) => void;
  onError?: (message: string) => void;
}

export async function streamGenieChat(
  body: { message: string; sessionId?: string },
  callbacks: StreamCallbacks,
): Promise<void> {
  const bearer = localStorage.getItem("tg_eval_bearer");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (bearer) headers.Authorization = `Bearer ${bearer}`;

  const res = await fetch(apiUrl("/api/agent/chat/stream"), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    credentials: "include",
  });

  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Stream request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() || "";

    for (const chunk of chunks) {
      const lines = chunk.split("\n");
      let eventName = "message";
      let dataStr = "";
      for (const line of lines) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      const parsed = JSON.parse(dataStr);
      if (eventName === "session") callbacks.onSession?.(parsed.sessionId);
      else if (eventName === "tool_start") callbacks.onToolStart?.(parsed);
      else if (eventName === "tool_result") callbacks.onToolResult?.(parsed);
      else if (eventName === "text_delta") callbacks.onTextDelta?.(parsed.delta);
      else if (eventName === "done") callbacks.onDone?.(parsed);
      else if (eventName === "error") callbacks.onError?.(parsed.message);
    }
  }
}
