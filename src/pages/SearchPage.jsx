import { useState } from 'react';
import toast from 'react-hot-toast';
import { Search, Camera, ExternalLink, TrendingUp } from 'lucide-react';
import { getSettings, callSerpApi, SERP_ENGINES } from '../utils/api';
import { useAppContext } from '../context/AppContext';

// Rank badge colour by position
function rankColor(pos) {
  if (pos === 1) return { bg: '#fef9c3', color: '#854d0e', border: '#fde68a' };
  if (pos <= 3)  return { bg: '#dcfce7', color: '#166534', border: '#bbf7d0' };
  if (pos <= 7)  return { bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' };
  return { bg: 'var(--navy-100)', color: 'var(--navy-600)', border: 'var(--navy-300)' };
}



function RankBadge({ position }) {
  if (position == null) return null;
  const c = rankColor(position);
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 3,
      padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 700,
      background: c.bg, color: c.color, border: `1px solid ${c.border}`,
      flexShrink: 0,
    }}>
      <TrendingUp size={10} />#{position}
    </span>
  );
}

// Engine tab button
function EngineTab({ engine, active, onClick }) {
  return (
    <button
      onClick={() => onClick(engine.id)}
      style={{
        padding: '7px 16px', borderRadius: 20, fontSize: 13, fontWeight: 600,
        cursor: 'pointer', border: '1px solid',
        background: active ? 'var(--accent)' : '#fff',
        color:      active ? '#fff' : 'var(--navy-600)',
        borderColor: active ? 'var(--accent)' : 'var(--navy-300)',
        transition: 'all 0.15s',
      }}
    >
      {engine.icon} {engine.label}
    </button>
  );
}

export default function SearchPage() {
  const [query,   setQuery]   = useState('');
  const [engine,  setEngine]  = useState('google');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const { setSearchResults }  = useAppContext();

  async function handleSearch(e) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;

    const settings = getSettings();
    if (!settings.serpApiKey) {
      toast.error('Set your SerpApi key in Settings first.');
      return;
    }

    setLoading(true);
    setResults(null);
    try {
      const data = await callSerpApi({ apiKey: settings.serpApiKey, query: q, engine, num: 10 });
      setResults(data);
      // Save to context for Keywords page
      setSearchResults({ topic: q, items: data.items, engine });
      if (data.items.length === 0) toast('No results found.', { icon: '🔍' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Engine label for display
  const engineLabel = SERP_ENGINES.find(e => e.id === engine)?.label || engine;

  return (
    <>
      {/* ── Search Hero ── */}
      <div className="search-hero">
        <div className="search-logo">Content<span>Search</span></div>

        {/* Engine selector */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
          {SERP_ENGINES.map(e => (
            <EngineTab key={e.id} engine={e} active={engine === e.id} onClick={setEngine} />
          ))}
        </div>

        <form
          onSubmit={handleSearch}
          style={{ width: '100%', maxWidth: 640, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
        >
          <div className="search-bar-wrapper">
            <Search size={18} style={{ color: 'var(--navy-400)', flexShrink: 0 }} />
            <input
              id="main-search-input"
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={`Search on ${engineLabel}…`}
              autoFocus
              autoComplete="off"
            />
            <button
              type="submit"
              className="search-bar-submit"
              disabled={loading || !query.trim()}
              id="search-submit-btn"
            >
              {loading
                ? <span className="spinner" style={{ width: 14, height: 14 }} />
                : <><Search size={14} /> Search</>}
            </button>
          </div>
          <p style={{ fontSize: 12, color: 'var(--navy-400)', textAlign: 'center' }}>
            Powered by SerpApi · Rank positions saved for keyword analysis
          </p>
        </form>
      </div>

      {/* ── Results ── */}
      {results && (
        <div className="serp-container">

          {/* Meta bar */}
          <div className="serp-meta">
            <span>
              <strong>{results.items.length}</strong> results on{' '}
              <strong>{engineLabel}</strong> for{' '}
              <strong>"{results.query}"</strong>
              &nbsp;·&nbsp; Report Date: <strong>{new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</strong>
            </span>
            <button
              onClick={() => toast.success('Search report saved to workspace')}
              className="btn btn-secondary btn-sm"
              style={{ padding: '4px 10px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <Camera size={11} /> Save Search Report
            </button>
          </div>



          {/* Featured snippet */}
          {results.featuredSnippet && (
            <div style={{
              background: 'var(--accent-subtle)', border: '1px solid #bfdbfe',
              borderRadius: 'var(--radius-lg)', padding: '14px 18px', marginBottom: 24,
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Featured Snippet
              </div>
              <div style={{ fontSize: 14, color: 'var(--navy-800)', lineHeight: 1.6 }}>
                {results.featuredSnippet.answer || results.featuredSnippet.snippet || JSON.stringify(results.featuredSnippet).slice(0, 200)}
              </div>
            </div>
          )}

          {/* Organic results */}
          {results.items.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon"><Search size={24} /></div>
              <h3>No results found</h3>
              <p>Try a different query or switch engines.</p>
            </div>
          ) : (
            results.items.map((item, i) => {
              return (
                <div key={i}>
                  <div className="serp-result" id={`result-${i}`}>
                    {/* URL + rank row */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <div className="serp-url" style={{ margin: 0 }}>
                        <ExternalLink size={11} />
                        {item.displayLink}
                      </div>
                      <RankBadge position={item.position} />
                    </div>
                    <a
                      href={item.link}
                      className="serp-title"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {item.title}
                    </a>
                    <div className="serp-snippet" style={{ marginBottom: 6 }}>{item.snippet}</div>
                  </div>
                  {i < results.items.length - 1 && <hr className="serp-result-divider" />}
                </div>
              );
            })
          )}

          {/* Related searches */}
          {results.relatedSearches?.length > 0 && (
            <div style={{ marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--navy-200)' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--navy-600)', marginBottom: 12 }}>
                Related Searches
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {results.relatedSearches.map((r, i) => (
                  <button
                    key={i}
                    onClick={() => { setQuery(r.query || r); }}
                    style={{
                      padding: '5px 14px', borderRadius: 20, fontSize: 13,
                      background: '#fff', border: '1px solid var(--navy-300)',
                      cursor: 'pointer', color: 'var(--navy-700)',
                    }}
                  >
                    🔍 {r.query || r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* People also ask */}
          {results.peopleAlsoAsk?.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--navy-600)', marginBottom: 12 }}>
                People Also Ask
              </div>
              {results.peopleAlsoAsk.slice(0, 4).map((q, i) => (
                <details key={i} style={{
                  background: '#fff', border: '1px solid var(--navy-200)', borderRadius: 'var(--radius-sm)',
                  padding: '12px 16px', marginBottom: 6, cursor: 'pointer', fontSize: 14,
                }}>
                  <summary style={{ fontWeight: 500, color: 'var(--navy-800)', listStyle: 'none', display: 'flex', justifyContent: 'space-between' }}>
                    {q.question} <span style={{ color: 'var(--navy-400)', fontSize: 18, lineHeight: 1 }}>+</span>
                  </summary>
                  {q.snippet && (
                    <div style={{ marginTop: 8, color: 'var(--navy-600)', lineHeight: 1.6, fontSize: 13 }}>
                      {q.snippet}
                    </div>
                  )}
                </details>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {!results && !loading && (
        <div className="empty-state" style={{ marginTop: 0 }}>
          <div className="empty-state-icon"><Search size={24} /></div>
          <h3>Start your research</h3>
          <p>Pick an engine above, enter a query, and see ranked results from across the web.</p>
        </div>
      )}

      {loading && (
        <div className="loading-overlay">
          <span className="spinner spinner-dark" />
          Searching {engineLabel}…
        </div>
      )}
    </>
  );
}
