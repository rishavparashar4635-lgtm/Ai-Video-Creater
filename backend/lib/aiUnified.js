const OpenAI = require('openai');
const { GoogleGenAI } = require('@google/genai');
const { getOpenAI } = require('./openai');
const { getGoogleGenAI } = require('./gemini');

/**
 * Single key: `AI_API_KEY` (alias `IMAGE_API_KEY`).
 * Choose provider with `AI_PLATFORM` (alias `IMAGE_AI_PLATFORM`):
 *   - `auto` — OpenAI if key starts with `sk-`, Gemini if it starts with `AIza`
 *   - `openai` | `gemini` — force that API regardless of prefix (must match your key)
 */
function unifiedAiKeyRaw() {
  let s = (process.env.AI_API_KEY || process.env.IMAGE_API_KEY || '').replace(/^\uFEFF/, '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/** @returns {'openai' | 'gemini' | 'auto'} */
function unifiedPlatformMode() {
  const m = (process.env.AI_PLATFORM || process.env.IMAGE_AI_PLATFORM || 'auto').toLowerCase().trim();
  if (m === 'openai' || m === 'gemini' || m === 'auto') return m;
  return 'auto';
}

/** Prefix-only guess; used when AI_PLATFORM=auto. */
function unifiedKeyPrefixKind() {
  const k = unifiedAiKeyRaw();
  if (!k) return null;
  if (k.startsWith('sk-')) return 'openai';
  if (k.startsWith('AIza')) return 'gemini';
  return null;
}

/**
 * Effective provider for AI_API_KEY.
 * @returns {'openai' | 'gemini' | null} — null if key missing, or auto mode with unrecognized prefix
 */
function unifiedEffectiveProvider() {
  const k = unifiedAiKeyRaw();
  if (!k) return null;
  const mode = unifiedPlatformMode();
  if (mode === 'openai') return 'openai';
  if (mode === 'gemini') return 'gemini';
  return unifiedKeyPrefixKind();
}

/** When AI_PLATFORM is explicit, warn if key shape disagrees (optional 400 in routes). */
function platformKeyMismatchHint() {
  const k = unifiedAiKeyRaw();
  if (!k) return null;
  const mode = unifiedPlatformMode();
  if (mode === 'auto') return null;
  if (mode === 'openai' && k.startsWith('AIza')) {
    return 'AI_PLATFORM=openai but AI_API_KEY looks like a Google key (AIza…). Set AI_PLATFORM=gemini or paste an OpenAI sk- key.';
  }
  if (mode === 'gemini' && k.startsWith('sk-')) {
    return 'AI_PLATFORM=gemini but AI_API_KEY looks like an OpenAI key (sk-…). Set AI_PLATFORM=openai or paste a Google AIza key.';
  }
  return null;
}

function getOpenAIClientForUnified() {
  const k = unifiedAiKeyRaw();
  if (k) {
    if (unifiedEffectiveProvider() !== 'openai') return null;
    const organization = (process.env.OPENAI_ORG_ID || '').replace(/^\uFEFF/, '').trim() || undefined;
    const project = (process.env.OPENAI_PROJECT_ID || '').replace(/^\uFEFF/, '').trim() || undefined;
    return new OpenAI({
      apiKey: k,
      ...(organization ? { organization } : {}),
      ...(project ? { project } : {}),
    });
  }
  return getOpenAI();
}

function getGoogleGenAIClientForUnified() {
  const k = unifiedAiKeyRaw();
  if (k) {
    if (unifiedEffectiveProvider() !== 'gemini') return null;
    return new GoogleGenAI({ apiKey: k });
  }
  return getGoogleGenAI();
}

module.exports = {
  unifiedAiKeyRaw,
  unifiedPlatformMode,
  unifiedKeyPrefixKind,
  unifiedEffectiveProvider,
  platformKeyMismatchHint,
  getOpenAIClientForUnified,
  getGoogleGenAIClientForUnified,
};
