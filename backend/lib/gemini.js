const { GoogleGenAI } = require('@google/genai');

function normalizeApiKeyEnv(raw) {
  let s = String(raw || '').replace(/^\uFEFF/, '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/** Google AI Studio / Gemini API key (AIza…). Supports common env aliases used with OpenAI in the same project. */
function geminiApiKey() {
  const raw =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.IMAGE_GEMINI_API_KEY ||
    '';
  return normalizeApiKeyEnv(raw);
}

function getGoogleGenAI() {
  const apiKey = geminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

module.exports = { getGoogleGenAI, geminiApiKey };
