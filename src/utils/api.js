// =============================================
// Content Audit Tool — API Utilities
// =============================================

// ---- localStorage keys ----
const KEYS = {
  groqApiKey:  'cat_groq_api_key',
  serpApiKey:  'cat_serp_api_key',
  // legacy keys — kept for graceful migration
  googleApiKey: 'cat_google_api_key',
  googleCx:     'cat_google_cx',
};

export function getSettings() {
  return {
    groqApiKey:  localStorage.getItem(KEYS.groqApiKey)  || '',
    serpApiKey:  localStorage.getItem(KEYS.serpApiKey)  || '',
  };
}

export function saveSettings({ groqApiKey, serpApiKey }) {
  if (groqApiKey !== undefined) localStorage.setItem(KEYS.groqApiKey, groqApiKey);
  if (serpApiKey !== undefined) localStorage.setItem(KEYS.serpApiKey, serpApiKey);
}

export function clearSettings() {
  Object.values(KEYS).forEach(k => localStorage.removeItem(k));
}

// =============================================
// Groq — AI Chat Completions
// =============================================
export async function callGroq({
  apiKey,
  systemPrompt,
  userMessage,
  model = 'llama-3.3-70b-versatile',
}) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userMessage  },
      ],
      temperature: 0.4,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Groq API error: ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

// =============================================
// SerpApi — Multi-Engine Search
// Supported engines: google, bing, duckduckgo, yahoo
// Docs: https://serpapi.com/search-api
// =============================================

export const SERP_ENGINES = [
  { id: 'google',     label: 'Google',     icon: '🔵' },
  { id: 'bing',       label: 'Bing',       icon: '🟢' },
  { id: 'duckduckgo', label: 'DuckDuckGo', icon: '🟡' },
  { id: 'yahoo',      label: 'Yahoo',      icon: '🟣' },
];

/**
 * Call SerpApi for any supported engine.
 * Returns a normalized array of result objects:
 * { position, title, link, displayLink, snippet }
 */
export async function callSerpApi({ apiKey, query, engine = 'google', num = 10 }) {
  if (!apiKey) throw new Error('SerpApi key is missing. Please set it in Settings.');

  const params = new URLSearchParams({
    api_key: apiKey,
    engine,
    q: query,
    num: String(num),
  });

  // Use Vite's dev proxy (/api/serp → https://serpapi.com) to avoid CORS.
  // Direct browser → serpapi.com calls are blocked by CORS policy.
  const res = await fetch(`/api/serp/search.json?${params}`);

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err?.error || `SerpApi error: ${res.status}`;
    throw new Error(msg);
  }

  const data = await res.json();

  // Normalise results across engines
  const organic = data.organic_results || [];
  return {
    totalResults: data.search_information?.total_results
      || data.search_information?.organic_results_state
      || organic.length,
    engine,
    query,
    items: organic.map(r => ({
      position:    r.position    ?? null,
      title:       r.title       ?? '',
      link:        r.link        ?? r.url ?? '',
      displayLink: r.displayed_link ?? r.display_url ?? r.link ?? '',
      snippet:     r.snippet     ?? r.description ?? '',
      favicon:     r.favicon     ?? null,
    })),
    // Extras
    featuredSnippet:  data.answer_box        ?? null,
    peopleAlsoAsk:    data.related_questions ?? [],
    relatedSearches:  data.related_searches  ?? [],
  };
}

// =============================================
// Parse JSON from AI response (handles markdown code fences)
// =============================================
export function parseJsonResponse(text) {
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  return JSON.parse(cleaned);
}
