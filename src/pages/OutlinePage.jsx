import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { LayoutList, Copy, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { getSettings, callGroq } from '../utils/api';
import { useAppContext } from '../context/AppContext';

export default function OutlinePage() {
  const { keywords, searchResults } = useAppContext();
  const [topic,    setTopic]    = useState('');
  const [reader,   setReader]   = useState('');
  const [primaryKeyword, setPrimaryKeyword] = useState('');
  const [outline,  setOutline]  = useState('');
  const [loading,  setLoading]  = useState(false);
  const [copied,   setCopied]   = useState(false);

  // Pre-populate topic and primaryKeyword on mount or when search results change
  useEffect(() => {
    if (searchResults?.topic) {
      setTopic(searchResults.topic);
      setPrimaryKeyword(searchResults.topic);
    }
  }, [searchResults]);

  async function handleGenerate() {
    if (!topic.trim())  { toast.error('Enter a topic.'); return; }
    if (!reader.trim()) { toast.error('Enter the target reader.'); return; }

    const { groqApiKey } = getSettings();
    if (!groqApiKey) { toast.error('Set your Groq API key in Settings.'); return; }

    const kw = primaryKeyword.trim() || topic.trim();

    setLoading(true);
    try {
      const userMessage =
        `Create a 100-word content outline for the following:\n` +
        `Topic: "${topic}"\n` +
        `Target Reader: ${reader}\n` +
        `Primary Keyword: "${kw}"\n\n` +
        `Format: Title, Target Reader, 4 key sections with brief bullet points, natural keyword placement, business-focused tone, no AI-hype language.`;

      const raw = await callGroq({
        apiKey: groqApiKey,
        systemPrompt: 'You are a senior B2B content strategist who creates concise, executive-focused content outlines. Write clearly, avoid buzzwords.',
        userMessage,
      });
      setOutline(raw.trim());
      toast.success('Outline generated!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(outline).catch(() => {});
    setCopied(true);
    toast.success('Outline copied to clipboard!');
    setTimeout(() => setCopied(false), 2500);
  }

  function handleClear() {
    setOutline('');
  }

  return (
    <>
      <div className="page-header">
        <h1>Outline Generator</h1>
        <p>Generate a business-focused 100-word content outline for executive readers.</p>
      </div>
      <div className="page-body">

        <div className="card">
          <div className="card-title">
            <LayoutList size={15} />
            Outline Parameters
          </div>

          <div className="outline-form-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 16 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="outline-topic">Topic</label>
              <input
                id="outline-topic"
                type="text"
                value={topic}
                onChange={e => setTopic(e.target.value)}
                placeholder="e.g. High-efficiency operations for mid-market firms"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="outline-reader">Target Reader</label>
              <input
                id="outline-reader"
                type="text"
                value={reader}
                onChange={e => setReader(e.target.value)}
                placeholder="e.g. Operations Director, mid-market manufacturing"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="outline-keyword">Primary Keyword</label>
              <div style={{ display: 'flex', gap: 8, flexDirection: 'column' }}>
                <input
                  id="outline-keyword"
                  type="text"
                  value={primaryKeyword}
                  onChange={e => setPrimaryKeyword(e.target.value)}
                  placeholder="Type a custom keyword or select shortlist below"
                />
                
                {/* Shortlist helper chips */}
                {(keywords.length > 0 || searchResults?.topic) && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {searchResults?.topic && (
                      <button
                        type="button"
                        onClick={() => setPrimaryKeyword(searchResults.topic)}
                        style={{
                          background: primaryKeyword === searchResults.topic ? 'var(--accent-bg)' : '#fff',
                          color: primaryKeyword === searchResults.topic ? 'var(--accent)' : 'var(--navy-600)',
                          border: `1px solid ${primaryKeyword === searchResults.topic ? 'var(--accent)' : 'var(--navy-200)'}`,
                          borderRadius: 12, padding: '2px 8px', fontSize: 11, cursor: 'pointer', transition: 'all 0.15s'
                        }}
                      >
                        🔍 Last Search: {searchResults.topic}
                      </button>
                    )}
                    {keywords.map((kw, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setPrimaryKeyword(kw.keyword)}
                        style={{
                          background: primaryKeyword === kw.keyword ? 'var(--accent-bg)' : '#fff',
                          color: primaryKeyword === kw.keyword ? 'var(--accent)' : 'var(--navy-600)',
                          border: `1px solid ${primaryKeyword === kw.keyword ? 'var(--accent)' : 'var(--navy-200)'}`,
                          borderRadius: 12, padding: '2px 8px', fontSize: 11, cursor: 'pointer', transition: 'all 0.15s'
                        }}
                      >
                        🔑 {kw.keyword}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={loading}
            id="generate-outline-btn"
          >
            {loading ? (
              <><span className="spinner" style={{ width: 14, height: 14 }} /> Generating…</>
            ) : (
              <><Sparkles size={14} /> Generate Outline</>
            )}
          </button>
        </div>

        {loading && (
          <div className="loading-overlay">
            <span className="spinner spinner-dark" />
            Crafting executive-focused outline…
          </div>
        )}

        {outline && !loading && (
          <div className="card" style={{ marginTop: 20 }}>
            <div className="flex-between mb-12">
              <div className="card-title" style={{ marginBottom: 0 }}>
                <LayoutList size={15} />
                Generated Outline
                <span className="tag" style={{ marginLeft: 6 }}>Editable</span>
              </div>
              <div className="flex-row">
                <button className="btn btn-ghost btn-sm" onClick={handleClear}>
                  <RefreshCw size={13} /> Clear
                </button>
                <button
                  className={`btn btn-secondary btn-sm ${copied ? 'btn-success' : ''}`}
                  onClick={handleCopy}
                  style={copied ? { background: 'var(--success-bg)', color: 'var(--success)', borderColor: '#86efac' } : {}}
                >
                  {copied ? <><Copy size={13} /> Copied!</> : <><Copy size={13} /> Copy</>}
                </button>
              </div>
            </div>

            <textarea
              className="outline-output-textarea"
              value={outline}
              onChange={e => setOutline(e.target.value)}
              spellCheck={false}
              id="outline-output"
              aria-label="Generated outline — editable"
            />
            <p className="hint" style={{ marginTop: 6 }}>
              You can edit the outline directly before copying.
            </p>
          </div>
        )}

        {!outline && !loading && (
          <div className="empty-state" style={{ marginTop: 32 }}>
            <div className="empty-state-icon">
              <LayoutList size={24} />
            </div>
            <h3>No outline yet</h3>
            <p>Fill in the fields above and click "Generate Outline" to create a business-focused content plan.</p>
          </div>
        )}

      </div>
    </>
  );
}
