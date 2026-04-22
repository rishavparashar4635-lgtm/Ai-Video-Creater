const OpenAI = require('openai');

/** Strip BOM / whitespace / optional wrapping quotes so .env quirks do not break auth. */
function openaiApiKey() {
  let s = (process.env.OPENAI_API_KEY || '').replace(/^\uFEFF/, '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

function getOpenAI() {
  const key = openaiApiKey();
  if (!key) return null;
  const organization = (process.env.OPENAI_ORG_ID || '').replace(/^\uFEFF/, '').trim() || undefined;
  const project = (process.env.OPENAI_PROJECT_ID || '').replace(/^\uFEFF/, '').trim() || undefined;
  return new OpenAI({
    apiKey: key,
    ...(organization ? { organization } : {}),
    ...(project ? { project } : {}),
  });
}

module.exports = { getOpenAI, openaiApiKey };
