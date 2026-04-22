const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
export const TOKEN_STORAGE_KEY = "aivideo_token";

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

function setToken(token) {
  if (!token) localStorage.removeItem(TOKEN_STORAGE_KEY);
  else localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

async function request(path, { method = "GET", headers, body, isFormData = false } = {}) {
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
    const err = new Error(message);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) return res.json();
  return res.text();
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

/** HTTP client for the Express backend. */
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
      window.location.assign("/Login");
    },
    logout: () => {
      setToken(null);
      window.location.assign("/Login");
    },
  },

  entities: {
    Project: entityClient("Project"),
    MusicTrack: entityClient("MusicTrack"),
  },

  integrations: {
    generateImage: (body) =>
      request("/integrations/generate-image", { method: "POST", body }),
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
