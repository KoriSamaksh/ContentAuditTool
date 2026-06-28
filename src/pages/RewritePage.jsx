import { useState } from 'react';
import toast from 'react-hot-toast';
import { GitCompare, Sparkles, AlertTriangle, CheckCircle, XCircle, Copy, Check } from 'lucide-react';
import { getSettings, callGroq, parseJsonResponse } from '../utils/api';

const PLATFORM_RULES = {
  linkedin: {
    label: 'LinkedIn Post',
    maxWords: 120,
    maxHashtags: 2,
    rules: 'First line must NOT open with "Excited to share", product names, or self-serving vendor news. Hook B2B executive readers (CFO/COO) with a direct business pain, counterintuitive stat, or peer insight. Post body must hold ONE point of view and NEVER use feature checkmark lists. Build credibility with specific outcomes before presenting a CTA. Keep the CTA soft (a question or invitation to discuss), not a pitch to schedule a demo. Maximum 120 words and 2 hashtags.',
  },
  instagram: {
    label: 'Instagram',
    maxWords: 120,
    maxHashtags: 10,
    rules: 'Needs a strong visual hook in the first sentence. Uses emojis for readability, ends with an engaging question for comments. Max 120 words.',
  },
  twitter: {
    label: 'X / Twitter',
    maxWords: 50,
    maxHashtags: 2,
    rules: 'Must be highly punchy, maximum 280 characters (~50 words), focused on a single key idea with 1-2 hashtags.',
  },
  facebook: {
    label: 'Facebook',
    maxWords: 80,
    maxHashtags: 2,
    rules: 'Community-oriented, friendly tone. Direct call-to-action to spark comments or shares. Max 80 words.',
  },
  blog: {
    label: 'Blog / Newsletter Intro',
    maxWords: 200,
    maxHashtags: 0,
    rules: 'Highly engaging storytelling hook, state the primary keyword in the first paragraph, and set up the problem. Max 200 words.',
  },
};

export default function RewritePage() {
  const [original, setOriginal] = useState('');
  const [rewrite, setRewrite] = useState('');
  const [platform, setPlatform] = useState('linkedin');
  const [loading, setLoading] = useState(false);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [copied, setCopied] = useState(false);

  const activeRules = PLATFORM_RULES[platform];

  // Helper counts
  const getWordCount = (text) => text.trim().split(/\s+/).filter(Boolean).length;
  const getHashtagCount = (text) => (text.match(/#[a-zA-Z0-9_]+/g) || []).length;

  const originalWords = getWordCount(original);
  const originalTags = getHashtagCount(original);
  const rewriteWords = getWordCount(rewrite);
  const rewriteTags = getHashtagCount(rewrite);

  // 1. AI Suggest Rewrite
  async function handleAutoSuggest() {
    const text = original.trim();
    if (!text) {
      toast.error('Paste your original post first so AI can suggest a rewrite.');
      return;
    }

    const { groqApiKey } = getSettings();
    if (!groqApiKey) {
      toast.error('Set your Groq API key in Settings first.');
      return;
    }

    setLoadingSuggest(true);
    try {
      const systemPrompt = `You are a world-class B2B content strategist. Rewrite the user's post to optimize it for ${platform}.
Follow these strict rules:
${activeRules.rules}

CRITICAL SUGGESTION RULES:
- Write a single, cohesive narrative paragraph with ONE clear point of view. Do NOT stitch together isolated sentence-level fixes that result in a disjointed, Frankenstein paragraph.
- BANNED BUZZWORDS: Do NOT use "competitive edge", "cutting-edge", "innovative", "operational efficiency", "improved risk posture", "streamline processes", "drive growth", "leverage", or "maximize ROI".
- Use concrete business examples, dollar figures, or time savings (e.g. "reduced month-end close from 9 days to 2" or "caught a duplicate invoice error before payment went out") instead of abstract corporate phrasing.

Return ONLY the rewritten post. No preamble, no explanation, no chat fluff.`;

      const suggested = await callGroq({
        apiKey: groqApiKey,
        systemPrompt,
        userMessage: `Rewrite this post according to the guidelines:\n\n"${text}"`,
      });

      setRewrite(suggested.trim());
      toast.success('AI Rewrite generated! You can now edit it or run the comparison.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingSuggest(false);
    }
  }

  // 2. Compare and Analyze
  async function handleCompare() {
    const origText = original.trim();
    const newText = rewrite.trim();

    if (!origText || !newText) {
      toast.error('Please fill in both the Original and Rewrite fields.');
      return;
    }

    const { groqApiKey } = getSettings();
    if (!groqApiKey) {
      toast.error('Set your Groq API key in Settings first.');
      return;
    }

    setLoading(true);
    setAnalysis(null);

    try {
      const systemPrompt = `You are an expert B2B copy auditor.
Compare the "Original Post" against the "Rewritten Post" for the platform "${platform}".
The platform rules are: ${activeRules.rules}

Analyze both from the perspective of a burned, busy, skeptical senior executive (CFO/COO) like Priya. Return a JSON object with this exact structure:
{
  "original_score": 1 to 10,
  "rewrite_score": 1 to 10,
  "buyer_stop_score": 1 to 10, // Likelihood (1 to 10) that a busy B2B CFO stops scrolling to read this rewrite instead of skipping it as vendor spam
  "original_issues": ["brief B2B/psychology issue description 1", "brief B2B/psychology issue description 2"],
  "fixed_points": ["what was successfully fixed in rewrite"],
  "still_wrong_points": [
     "what is still wrong in the rewrite based on rules. Note: Flag if the rewrite feels like a disjointed Frankenstein paragraph of stitched-together sentence fixes instead of a single cohesive narrative. Flag if abstract corporate jargon like 'operational efficiency' or 'risk posture' was used instead of concrete outcomes."
  ],
  "missing_points": ["what is missing in the rewrite that was required (e.g. CTA, specific target readers, hook details, or concrete peer proof details)"],
  "verdict_title": "e.g., MUCH BETTER / READY TO POST / NEEDS MINOR FIXES",
  "verdict_description": "2-3 sentences summarizing if it works, why it works from a buyer psychology standpoint (e.g., 'Priya reads line 1 and doesn't scroll past because it addresses X pain directly...'), and what final tweak to make."
}

Return ONLY the raw JSON object. No markdown formatting, no code fences.`;

      const userMessage = `Original Post:\n"${origText}"\n\nRewritten Post:\n"${newText}"`;

      const raw = await callGroq({
        apiKey: groqApiKey,
        systemPrompt,
        userMessage,
      });

      let parsed;
      try {
        parsed = parseJsonResponse(raw);
      } catch {
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          try { parsed = JSON.parse(match[0]); } catch { parsed = null; }
        }
      }

      if (!parsed) {
        throw new Error("AI output was not in valid JSON format. Please try again.");
      }

      setAnalysis(parsed);
      toast.success('Comparison complete!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCopyRewrite() {
    navigator.clipboard.writeText(rewrite).catch(() => {});
    setCopied(true);
    toast.success('Rewrite copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <div className="page-header">
        <h1>Rewrite & Compare</h1>
        <p>Compare original draft vs rewrite side-by-side. Check against platform rules and verify B2B effectiveness.</p>
      </div>

      <div className="page-body">
        {/* Rules Card */}
        <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid var(--accent)' }}>
          <div className="card-title" style={{ marginBottom: 8 }}>
            <GitCompare size={15} /> Platform Rules Selector
          </div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="form-group" style={{ marginBottom: 0, flex: '1 1 200px' }}>
              <select
                value={platform}
                onChange={(e) => {
                  setPlatform(e.target.value);
                  setAnalysis(null);
                }}
                style={{ fontWeight: 600, color: 'var(--navy-900)' }}
              >
                {Object.entries(PLATFORM_RULES).map(([key, val]) => (
                  <option key={key} value={key}>{val.label}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: '2 1 400px', fontSize: 13, color: 'var(--navy-600)' }}>
              <strong>Current Rules:</strong> {activeRules.rules}
            </div>
          </div>
        </div>

        {/* Side-by-Side Editors */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          {/* Original Panel */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <label htmlFor="original-post" style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>🔴</span> Original Draft
            </label>
            <textarea
              id="original-post"
              placeholder="Paste the bad or draft post here..."
              value={original}
              onChange={(e) => setOriginal(e.target.value)}
              style={{ flex: 1, minHeight: 200, resize: 'vertical' }}
            />
            <div className="flex-between" style={{ marginTop: 8, fontSize: 12, color: 'var(--navy-500)' }}>
              <span>Words: <strong>{originalWords}</strong></span>
              <span>Hashtags: <strong>{originalTags}</strong></span>
            </div>
          </div>

          {/* Rewrite Panel */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <label htmlFor="rewritten-post" style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>🟢</span> Rewritten Version
            </label>
            <textarea
              id="rewritten-post"
              placeholder="Write your new version here, or click 'AI Suggest' below..."
              value={rewrite}
              onChange={(e) => setRewrite(e.target.value)}
              style={{ flex: 1, minHeight: 200, resize: 'vertical' }}
            />
            <div className="flex-between" style={{ marginTop: 8, fontSize: 12, color: 'var(--navy-500)' }}>
              <span>
                Words: <strong style={{ color: rewriteWords > activeRules.maxWords ? 'var(--error)' : 'inherit' }}>
                  {rewriteWords}
                </strong> / {activeRules.maxWords}
              </span>
              <span>
                Hashtags: <strong style={{ color: rewriteTags > activeRules.maxHashtags ? 'var(--error)' : 'inherit' }}>
                  {rewriteTags}
                </strong> / {activeRules.maxHashtags}
              </span>
            </div>
          </div>
        </div>

        {/* Actions Row */}
        <div className="flex-row" style={{ justifyContent: 'center', gap: 12, marginBottom: 30 }}>
          <button
            className="btn btn-secondary"
            onClick={handleAutoSuggest}
            disabled={loadingSuggest || loading || !original.trim()}
          >
            {loadingSuggest ? (
              <><span className="spinner spinner-dark" style={{ width: 14, height: 14 }} /> Generating Suggestion...</>
            ) : (
              <><Sparkles size={14} style={{ color: 'var(--accent)' }} /> AI Rewrite For Me</>
            )}
          </button>

          <button
            className="btn btn-primary btn-lg"
            onClick={handleCompare}
            disabled={loading || loadingSuggest || !original.trim() || !rewrite.trim()}
            id="compare-btn"
          >
            {loading ? (
              <><span className="spinner" style={{ width: 16, height: 16 }} /> Comparing Drafts...</>
            ) : (
              <><GitCompare size={16} /> Compare & Analyze</>
            )}
          </button>

          {rewrite.trim() && (
            <button className="btn btn-secondary" onClick={handleCopyRewrite}>
              {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy Rewrite</>}
            </button>
          )}
        </div>

        {loading && (
          <div className="loading-overlay">
            <span className="spinner spinner-dark" />
            Comparing structures, hooks, counts, and judging B2B effectiveness...
          </div>
        )}

        {/* Analysis Output */}
        {analysis && !loading && (
          <div style={{ marginTop: 24 }}>
            {/* Scorecards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginBottom: 20 }}>
              <div className="card" style={{ textAlign: 'center', background: 'var(--error-bg)', borderColor: '#fca5a5' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--error)', textTransform: 'uppercase' }}>Original Draft Score</div>
                <div style={{ fontSize: 48, fontWeight: 800, color: 'var(--error)', margin: '10px 0' }}>{analysis.original_score}/10</div>
                <p className="text-sm text-muted">Hook failure, generic language, or rule breaches.</p>
              </div>

              <div className="card" style={{ textAlign: 'center', background: 'var(--success-bg)', borderColor: '#86efac' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase' }}>Rewritten Draft Score</div>
                <div style={{ fontSize: 48, fontWeight: 800, color: 'var(--success)', margin: '10px 0' }}>{analysis.rewrite_score}/10</div>
                <p className="text-sm text-muted">Proper executive framing and strict rules validation.</p>
              </div>

              <div className="card" style={{ textAlign: 'center', background: '#f5f3ff', borderColor: '#ddd6fe' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#7c3aed', textTransform: 'uppercase' }}>CFO Scroll-Stop Rate</div>
                <div style={{ fontSize: 48, fontWeight: 800, color: '#7c3aed', margin: '10px 0' }}>{(analysis.buyer_stop_score || analysis.rewrite_score)}/10</div>
                <p className="text-sm text-muted">Likelihood that a busy CFO stops scrolling to read.</p>
              </div>
            </div>

            {/* Verdict Card */}
            <div className="card" style={{
              background: '#f8fafc',
              borderLeft: `6px solid ${analysis.rewrite_score >= 8 ? 'var(--success)' : 'var(--warning)'}`,
              marginBottom: 20,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                {analysis.rewrite_score >= 8 ? (
                  <CheckCircle size={20} style={{ color: 'var(--success)' }} />
                ) : (
                  <AlertTriangle size={20} style={{ color: 'var(--warning)' }} />
                )}
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--navy-900)' }}>
                  Verdict: {analysis.verdict_title}
                </h3>
              </div>
              <p style={{ fontSize: 14, color: 'var(--navy-700)', lineHeight: 1.6 }}>
                {analysis.verdict_description}
              </p>
            </div>

            {/* What Changed Table */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--navy-200)', background: 'var(--navy-50)', fontWeight: 700 }}>
                🔬 Compare & Contrast Breakdown
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr' }}>
                {/* Column 1: Fixed */}
                <div style={{ padding: 20, borderRight: '1px solid var(--navy-200)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircle size={14} /> What Was Fixed
                  </div>
                  {analysis.fixed_points?.length > 0 ? (
                    <ul style={{ paddingLeft: 16, fontSize: 13, color: 'var(--navy-700)', lineHeight: 1.8 }}>
                      {analysis.fixed_points.map((pt, idx) => <li key={idx}>{pt}</li>)}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted">No improvements identified.</p>
                  )}
                </div>

                {/* Column 2: Still Wrong */}
                <div style={{ padding: 20, borderRight: '1px solid var(--navy-200)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--error)', textTransform: 'uppercase', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <XCircle size={14} /> Still Violating Rules
                  </div>
                  {analysis.still_wrong_points?.length > 0 ? (
                    <ul style={{ paddingLeft: 16, fontSize: 13, color: 'var(--navy-700)', lineHeight: 1.8 }}>
                      {analysis.still_wrong_points.map((pt, idx) => <li key={idx} style={{ color: 'var(--error)' }}>{pt}</li>)}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted" style={{ color: 'var(--success)' }}>✓ No active violations!</p>
                  )}
                </div>

                {/* Column 3: Missing */}
                <div style={{ padding: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--warning)', textTransform: 'uppercase', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <AlertTriangle size={14} /> Missing B2B Elements
                  </div>
                  {analysis.missing_points?.length > 0 ? (
                    <ul style={{ paddingLeft: 16, fontSize: 13, color: 'var(--navy-700)', lineHeight: 1.8 }}>
                      {analysis.missing_points.map((pt, idx) => <li key={idx}>{pt}</li>)}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted" style={{ color: 'var(--success)' }}>✓ All essential B2B elements included!</p>
                  )}
                </div>
              </div>
            </div>

            {/* Original Draft Issues details */}
            {analysis.original_issues?.length > 0 && (
              <div className="card" style={{ marginTop: 20 }}>
                <div className="card-title" style={{ marginBottom: 12, color: 'var(--error)' }}>
                  <AlertTriangle size={15} /> Specific Flaws Identified in Original Draft
                </div>
                <ul style={{ paddingLeft: 20, fontSize: 14, color: 'var(--navy-700)', lineHeight: 1.8 }}>
                  {analysis.original_issues.map((issue, idx) => (
                    <li key={idx} style={{ marginBottom: 6 }}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
