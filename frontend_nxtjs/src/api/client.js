const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "/api";
export const TOKEN_STORAGE_KEY = "aivideo_token";

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

function setToken(token) {
  if (!token) localStorage.removeItem(TOKEN_STORAGE_KEY);
  else localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

/**
 * Same as `request` but never throws — use for flows where HTTP errors are expected
 * (avoids Next.js dev overlay treating billing/validation errors as uncaught exceptions).
 * @returns {{ ok: true, data: unknown } | { ok: false, status: number, message: string, payload?: unknown }}
 */
async function requestResult(path, { method = "GET", headers, body, isFormData = false } = {}) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    credentials: "include",
  });

  if (!res.ok) {
    let payload;
    try {
      payload = await res.json();
    } catch {
      const text = await res.text().catch(() => "");
      payload = {
        error: text?.trim()
          ? text.slice(0, 500)
          : `Request failed (${res.status} ${res.statusText || ""})`.trim(),
      };
    }
    const message =
      payload?.error ||
      payload?.message ||
      (typeof payload === "string" ? payload : null) ||
      `Request failed (${res.status})`;
    return { ok: false, status: res.status, message, payload };
  }

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : await res.text();
  return { ok: true, data };
}

async function request(path, options) {
  const r = await requestResult(path, options);
  if (!r.ok) {
    const err = new Error(r.message);
    err.status = r.status;
    err.payload = r.payload;
    throw err;
  }
  return r.data;
}

function entityClient(entityName) {
  return {
    list: async (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/entities/${encodeURIComponent(entityName)}${qs ? `?${qs}` : ""}`);
    },
    filter: async (filters = {}) => {
      const qs = new URLSearchParams(filters).toString();
      return request(`/entities/${encodeURIComponent(entityName)}${qs ? `?${qs}` : ""}`);
    },
    create: async (data) => {
      return request(`/entities/${encodeURIComponent(entityName)}`, { method: "POST", body: data });
    },
    update: async (id, data) => {
      return request(`/entities/${encodeURIComponent(entityName)}/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: data,
      });
    },
    delete: async (id) => {
      return request(`/entities/${encodeURIComponent(entityName)}/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    },
  };
}

/** HTTP client for the Express backend (`/api` via Next rewrites by default). */
export const api = {
  auth: {
    me: () => request("/auth/me"),
    login: async ({ email, password }) => {
      const result = await request("/auth/login", { method: "POST", body: { email, password } });
      if (result?.token) setToken(result.token);
      return result;
    },
    register: async ({ email, password, full_name }) => {
      const result = await request("/auth/register", {
        method: "POST",
        body: { email, password, full_name },
      });
      if (result?.token) setToken(result.token);
      return result;
    },
    updateMe: (data) => request("/auth/me", { method: "PUT", body: data }),
    redirectToLogin: () => {
      setToken(null);
      window.location.assign("/login");
    },
    logout: () => {
      setToken(null);
      window.location.assign("/login");
    },
  },

  entities: {
    Project: entityClient("Project"),
    MusicTrack: entityClient("MusicTrack"),
  },

  integrations: {
    /** Returns `{ ok, data }` — does not throw on HTTP error (see `requestResult`). */
    generateImage: (body) =>
      requestResult("/integrations/generate-image", { method: "POST", body }),
    uploadFile: ({ file }) => {
      const form = new FormData();
      form.append("file", file);
      return request("/integrations/upload", { method: "POST", body: form, isFormData: true });
    },
    invokeLlm: (payload) => request("/integrations/llm", { method: "POST", body: payload }),
    sendEmail: (payload) => request("/integrations/send-email", { method: "POST", body: payload }),
  },

  videos: {
    generate: (body) => request("/videos/generate", { method: "POST", body }),
  },
};
