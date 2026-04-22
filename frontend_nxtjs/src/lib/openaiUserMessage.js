const BILLING = "https://platform.openai.com/account/billing";
const GOOGLE_AI_PROJECTS = "https://ai.google.dev/gemini-api/docs/billing";

/**
 * Maps common OpenAI API errors to clearer copy for toasts.
 * @param {Error & { status?: number }} err
 * @returns {{ title: string; description?: string; actionUrl?: string; actionLabel?: string }}
 */
export function friendlyOpenAIError(err) {
  const raw = (err?.message || "").trim();
  const lower = raw.toLowerCase();

  if (
    lower.includes("gemini image quota is 0") ||
    (lower.includes("quota") && lower.includes("limit: 0")) ||
    (err?.status === 503 && lower.includes("gemini"))
  ) {
    return {
      title: "No Gemini image quota",
      description:
        "This Google project/key has 0 image quota for the selected model. Use another Google project/key with image quota, enable billing, or add OPENAI_API_KEY to use OpenAI for image generation.",
    };
  }

  if (lower.includes("google image:") && lower.includes("openai fallback:")) {
    return {
      title: "Could not generate an image",
      description: raw,
    };
  }

  if (
    lower.includes("imagen") &&
    (lower.includes("paid plan") || lower.includes("only available on paid") || lower.includes("upgrade your account"))
  ) {
    return {
      title: "Google Imagen needs a paid project",
      description:
        "Imagen image generation is not enabled on this API key’s plan. Enable billing on your Google AI project, or set GEMINI_IMAGE_MODE=native in backend/.env to use Gemini native image models instead, then restart the server.",
      actionUrl: lower.includes("ai.dev/projects") ? "https://ai.dev/projects" : GOOGLE_AI_PROJECTS,
      actionLabel: "Google AI billing",
    };
  }

  const looksGoogle =
    lower.includes("google image:") ||
    lower.includes("gemini") ||
    lower.includes("generativelanguage") ||
    lower.includes("vertex ai") ||
    lower.includes("google api") ||
    lower.includes("resource_exhausted") ||
    lower.includes("resource exhausted");

  if (err?.status === 429 && looksGoogle) {
    return {
      title: "Google API rate limit",
      description:
        "Google returned HTTP 429 (quota/rate limit). Wait 30–60 seconds and retry. If this keeps happening with 'limit: 0', your current project has no image quota for that model; switch model/project, enable billing, or use OpenAI for images. See https://ai.google.dev/gemini-api/docs/rate-limits",
    };
  }

  if (err?.status === 429) {
    const openAiBillingish =
      lower.includes("insufficient_quota") ||
      lower.includes("billing") ||
      lower.includes("exceeded your current quota") ||
      lower.includes("hard limit");
    if (openAiBillingish && !looksGoogle) {
      return {
        title: "OpenAI billing or quota limit",
        description:
          "OpenAI returned HTTP 429 (often quota or billing). On platform.openai.com check Billing and Usage limits. If you also use Gemini, keep GEMINI_API_KEY in backend/.env so images can use Google when OpenAI is capped.",
        actionUrl: BILLING,
        actionLabel: "Open billing",
      };
    }
    return {
      title: "Rate limited",
      description:
        raw ||
        "The provider asked you to slow down (HTTP 429). Wait a minute before trying again.",
    };
  }

  if (
    !looksGoogle &&
    (lower.includes("billing") ||
      lower.includes("hard limit") ||
      lower.includes("insufficient_quota") ||
      lower.includes("exceeded your current quota") ||
      lower.includes("resource has been exhausted") ||
      lower.includes("resource_exhausted"))
  ) {
    return {
      title: "OpenAI billing limit reached",
      description:
        "OpenAI is blocking requests until the account can spend again. On platform.openai.com: open Billing → add a payment method or credits; open Settings → Limits and raise or remove the monthly hard cap; confirm this API key’s org has budget. If you use multiple orgs, set OPENAI_ORG_ID in backend/.env. For images: add GEMINI_API_KEY (or GOOGLE_API_KEY) alongside your OpenAI key, restart the backend — image generation will switch to Gemini automatically when both are set (IMAGE_GEMINI_FALLBACK=auto, the default).",
      actionUrl: BILLING,
      actionLabel: "Open billing",
    };
  }

  if ((lower.includes("resource has been exhausted") || lower.includes("resource_exhausted")) && looksGoogle) {
    return {
      title: "Google API quota exhausted",
      description:
        raw ||
        "Google’s Generative Language API returned RESOURCE_EXHAUSTED. Wait and retry, or check quotas in Google AI Studio.",
    };
  }

  if (lower.includes("invalid api key") || lower.includes("incorrect api key")) {
    return {
      title: "Invalid API key",
      description: "Check OPENAI_API_KEY in backend/.env and restart the server.",
    };
  }

  return {
    title: raw || "Request failed",
    description: err?.status ? `HTTP ${err.status}` : undefined,
  };
}
