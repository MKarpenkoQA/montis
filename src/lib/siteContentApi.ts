import type { SiteContent } from "../content/types";

const parseError = async (response: Response): Promise<string> => {
  const body = await response.json().catch(() => ({}));
  if (typeof body.error === "string") return body.error;
  if (response.status === 413) return "Файл слишком большой для сервера";
  if (response.status === 401) return "Сессия истекла — войдите снова";
  return `Запрос не выполнен: ${response.status}`;
};

/**
 * Уникальный параметр в URL — защита от промежуточных кэшей (nginx на хостинге
 * кэширует GET-ответы, даже динамические), плюс cache: "no-store" для браузера.
 */
const fresh = (url: string): string => `${url}${url.includes("?") ? "&" : "?"}_=${Date.now()}`;

export const fetchSiteContent = async (): Promise<SiteContent> => {
  const response = await fetch(fresh("/api/content"), { cache: "no-store" });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<SiteContent>;
};

export const saveSiteContent = async (content: SiteContent): Promise<SiteContent> => {
  const response = await fetch("/api/content", {
    method: "PUT",
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<SiteContent>;
};

export const checkAuth = async (): Promise<{ authenticated: boolean }> => {
  const response = await fetch(fresh("/api/auth/me"), { credentials: "include", cache: "no-store" });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<{ authenticated: boolean }>;
};

export const login = async (password: string): Promise<{ ok: boolean }> => {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<{ ok: boolean }>;
};

export const logout = async (): Promise<{ ok: boolean }> => {
  const response = await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<{ ok: boolean }>;
};

export const uploadFile = async (file: File): Promise<{ url: string }> => {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch("/api/upload", {
    method: "POST",
    body: form,
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<{ url: string }>;
};

export const changePassword = async (current: string, next: string): Promise<{ ok: boolean }> => {
  const response = await fetch("/api/auth/password", {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current, next }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<{ ok: boolean }>;
};
