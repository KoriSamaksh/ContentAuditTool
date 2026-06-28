import { useState } from 'react';
import toast from 'react-hot-toast';
import { Tag, Copy, Check, AlertCircle, Sparkles, Users, User, Eye, TrendingUp } from 'lucide-react';
import { getSettings, callGroq, parseJsonResponse } from '../utils/api';
import { useAppContext } from '../context/AppContext';

export default function KeywordsPage() {
  const { searchResults, keywords, setKeywords } = useAppContext();
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);

  async function handleSuggest() {
    const settings = getSettings();
    if (!settings.groqApiKey) { toast.error('Set your Groq API key in Settings.'); return; }
    if (!searchResults?.items?.length) {
      toast.error('Run a search first to provide context.');
      return;
    }

    setLoading(true);
    try {
      const snippets = searchResults.items
        .slice(0, 8)
        .map((r, i) => `${r.position != null ? `#${r.position}` : i + 1}. "${r.title}" — ${r.snippet}`)
        .join('\n');

      const engine = searchResults.engine || 'Google';
      const userMessage = `Given these ${engine} search results for "${searchResults.topic}" (with their SERP rank positions):\n${snippets}\n\nSuggest the 3 high-intent search keywords a B2B decision maker would search. Use the current context of June 2026. For each keyword, return:
- keyword: the search term
- reason: one-line reason why B2B decision makers search it
- rank: relevance rank (1, 2, or 3)
- trend: trend direction ('rising', 'stable', or 'declining')

Return strictly as JSON array: [{keyword, reason, rank, trend}]`;

      const raw = await callGroq({
        apiKey: settings.groqApiKey,
        systemPrompt: 'You are a B2B SEO strategist who understands what senior executives search for. Return valid JSON only, no markdown.',
        userMessage,
      });

      let parsed;
      try {
        parsed = parseJsonResponse(raw);
      } catch {
        const match = raw.match(/\{[\s\S]*\}/) || raw.match(/\[[\s\S]*\]/);
        if (match) {
          try { parsed = JSON.parse(match[0]); } catch { parsed = null; }
        }
      }
      
      const suggestedKeywords = Array.isArray(parsed) ? parsed.map((item, idx) => {
        if (typeof item === 'string') {
          return {
            keyword: item,
            reason: 'Relevant search keyword.',
            rank: idx + 1,
            trend: 'stable'
          };
        } else if (item && typeof item === 'object') {
          return {
            keyword: item.keyword || item.tag || '',
            reason: item.reason || 'High intent B2B keyword',
            rank: Number(item.rank || idx + 1),
            trend: String(item.trend || 'stable').toLowerCase()
          };
        }
        return null;
      }).filter(Boolean) : [];

      if (suggestedKeywords.length === 0) {
        throw new Error('AI failed to suggest any keywords. Please try again.');
      }

      setKeywords(suggestedKeywords);
      toast.success(`Generated ${suggestedKeywords.length} suggestions based on current trends.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  function copyKeyword(kw, idx) {
    navigator.clipboard.writeText(kw.keyword || kw).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
    toast.success(`Copied: ${kw.keyword || kw}`);
  }

  function copyAll() {
    const text = keywords.map((k, i) => `${i + 1}. ${k.keyword} — ${k.reason}`).join('\n');
    navigator.clipboard.writeText(text).catch(() => {});
    toast.success('All keywords copied!');
  }

  return (
    <>
      <div className="page-header">
        <h1>Keyword Shortlist</h1>
        <p>AI-suggested keywords a B2B decision maker would most likely search, based on your latest search.</p>
      </div>
      <div className="page-body">

        {/* Context panel */}
        {searchResults?.topic ? (
          <div className="context-panel">
            <strong>Context topic:</strong> "{searchResults.topic}"
            &nbsp;·&nbsp; <strong>{searchResults.items?.length || 0}</strong> results
            &nbsp;·&nbsp; Engine: <strong style={{ textTransform: 'capitalize' }}>{searchResults.engine || 'google'}</strong>
          </div>
        ) : (
          <div className="no-context-warning">
            <AlertCircle size={16} />
            No search results yet. Go to the{' '}
            <a href="/search" style={{ color: 'inherit', fontWeight: 600 }}>Search page</a>{' '}
            and run a query first.
          </div>
        )}

        <div className="card">
          <div className="card-title">
            <Tag size={15} />
            Keyword Suggestions
          </div>

          <div className="flex-row">
            <button
              className="btn btn-primary"
              onClick={handleSuggest}
              disabled={loading || !searchResults?.items?.length}
              id="suggest-keywords-btn"
            >
              {loading ? (
                <><span className="spinner" style={{ width: 14, height: 14 }} /> Generating…</>
              ) : (
                <><Sparkles size={14} /> Suggest Best Keywords</>
              )}
            </button>
            {keywords.length > 0 && (
              <button className="btn btn-secondary" onClick={copyAll}>
                <Copy size={13} /> Copy All
              </button>
            )}
          </div>
        </div>

        {loading && (
          <div className="loading-overlay">
            <span className="spinner spinner-dark" />
            Analyzing search results for executive keywords…
          </div>
        )}

        {!loading && keywords.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--navy-800)', marginBottom: 14 }}>
              Ranked Keywords for B2B Executive Audience
            </h2>
            {keywords.map((kw, i) => (
              <div key={i} className="keyword-card" id={`keyword-${i}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                  <div className="keyword-rank">{kw.rank || i + 1}</div>
                  <div className="keyword-main" style={{ flex: 1 }}>
                    <div className="keyword-term" style={{ fontFamily: 'monospace', fontWeight: 700 }}>{kw.keyword}</div>
                    <div className="keyword-reason">{kw.reason}</div>
                  </div>
                  <button
                    className={`keyword-copy-btn ${copiedIdx === i ? 'copied' : ''}`}
                    onClick={() => copyKeyword(kw, i)}
                    title="Copy keyword"
                    style={{ flexShrink: 0 }}
                  >
                    {copiedIdx === i ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                  </button>
                </div>
                
                {kw.trend && (
                  <div style={{ paddingLeft: 46, paddingTop: 6 }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '2px 8px',
                      borderRadius: 12,
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      background: kw.trend === 'rising' || kw.trend === 'active' ? '#dcfce7' : '#f1f5f9',
                      color: kw.trend === 'rising' || kw.trend === 'active' ? '#166534' : 'var(--navy-500)',
                    }}>
                      <TrendingUp size={10} />
                      Trend: {kw.trend}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!loading && keywords.length === 0 && searchResults?.topic && (
          <div className="empty-state" style={{ marginTop: 32 }}>
            <div className="empty-state-icon">
              <Tag size={24} />
            </div>
            <h3>No keywords yet</h3>
            <p>Click "Suggest Best Keywords" to generate AI-powered recommendations.</p>
          </div>
        )}

      </div>
    </>
  );
}
