import { useState } from 'react';
import toast from 'react-hot-toast';
import { Hash, Copy, Check, Sparkles, RefreshCw, TrendingUp, Users, Eye, User } from 'lucide-react';
import { getSettings, callGroq, callSerpApi, parseJsonResponse } from '../utils/api';

// ─── Platform config ──────────────────────────────────────────────────────────
const PLATFORMS = [
  {
    id: 'linkedin',
    label: 'LinkedIn',
    icon: '💼',
    color: '#0A66C2',
    bg: '#EBF3FB',
    border: '#B0D0ED',
    tip: 'Professional B2B tags',
    metricLabel: 'Posts',
    reachLabel: 'Reach',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    icon: '📸',
    color: '#E1306C',
    bg: '#FDF0F5',
    border: '#F5C0D4',
    tip: 'Visual discovery tags',
    metricLabel: 'Posts',
    reachLabel: 'Impressions',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    icon: '▶️',
    color: '#FF0000',
    bg: '#FFF0F0',
    border: '#FFCCCC',
    tip: 'Video search queries',
    metricLabel: 'Videos',
    reachLabel: 'Views',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    icon: '📘',
    color: '#1877F2',
    bg: '#EEF4FF',
    border: '#B8D0F8',
    tip: 'Community topics',
    metricLabel: 'Groups',
    reachLabel: 'Reach',
  },
  {
    id: 'blog',
    label: 'Blog / SEO',
    icon: '📝',
    color: '#059669',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    tip: 'SEO keyword search tags',
    metricLabel: 'Search Vol',
    reachLabel: 'Potential Traffic',
  },
  {
    id: 'slack',
    label: 'Slack',
    icon: '💬',
    color: '#4A154B',
    bg: '#F5EEF5',
    border: '#D5B8D6',
    tip: 'Internal Channel Names',
    metricLabel: 'Active Members',
    reachLabel: 'Messages/Day',
  },
  {
    id: 'twitter',
    label: 'X / Twitter',
    icon: '🐦',
    color: '#000000',
    bg: '#F5F5F5',
    border: '#CCCCCC',
    tip: 'Real-time trends',
    metricLabel: 'Tweets/Hr',
    reachLabel: 'Impressions',
  },
];

// ─── Groq prompt ──────────────────────────────────────────────────────────────
function buildPrompt(topic, selectedPlatforms, serpContext) {
  const platformList = selectedPlatforms.join(', ');
  const context = serpContext
    ? `\n\nReal-time search context for this topic:\n${serpContext}`
    : '';

  return `You are a B2B and social media content strategist.
Topic / Content: "${topic}"${context}

Generate currently trending and highly relevant hashtags for each of these platforms: ${platformList}.

Rules for tags generation:
- For LinkedIn: B2B professional hashtags. 5-8 tags.
- For Instagram: Broad + niche hashtags. 8-12 tags.
- For YouTube: Searchable video terms/phrases. 6-10 tags.
- For Facebook: Community & engagement topics. 5-8 tags.
- For Blog/SEO: SEO keyword search tags. 6-10 tags.
- For X/Twitter: Real-time news/trend style tags. 5-8 tags.
- For Slack: Return Slack channel recommendations (formatted as lowercase, hyphenated channel names, e.g. #marketing-ops, #product-delivery). 5-8 tags.

For each hashtag or channel tag, estimate its popularity ranking (rank #1 is most popular), usage volume (e.g., post count, or member count for Slack), impressions/reach (e.g. monthly impressions, or daily messages for Slack), creator/user count (how many unique people/users are using this tag, e.g. '12K users' or '8.4K creators'), and trend direction (e.g., 'rising', 'stable').

Return strictly as a JSON object of arrays of objects:
{
  "platform_id": [
    { "tag": "#example", "rank": 1, "posts": "120K posts", "users": "12K creators", "impressions": "1.2M impressions", "trend": "rising" }
  ]
}

Only include platforms that were requested: ${selectedPlatforms.join(', ')}. Return raw JSON, no markdown formatting.`;
}

// ─── Single platform card ─────────────────────────────────────────────────────
function PlatformHashtagCard({ platform, hashtags }) {
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  
  const p = PLATFORMS.find(x => x.id === platform) || { 
    label: platform, 
    icon: '#', 
    color: '#64748b', 
    bg: '#f8fafc', 
    border: '#e2e8f0', 
    tip: '',
    metricLabel: 'Usage',
    reachLabel: 'Reach'
  };

  function copyOne(tag, i) {
    navigator.clipboard.writeText(tag).catch(() => {});
    setCopiedIdx(i);
    setTimeout(() => setCopiedIdx(null), 1800);
  }

  function copyAll() {
    const allTagsStr = hashtags.map(h => typeof h === 'object' ? h.tag : h).join(' ');
    navigator.clipboard.writeText(allTagsStr).catch(() => {});
    setCopiedAll(true);
    toast.success(`${p.label} hashtags copied!`);
    setTimeout(() => setCopiedAll(false), 2000);
  }

  return (
    <div style={{
      background: '#fff',
      border: `1px solid ${p.border}`,
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      marginBottom: 20,
      boxShadow: 'var(--shadow-sm)'
    }}>
      {/* Card header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 18px', background: p.bg,
        borderBottom: `1px solid ${p.border}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 22 }}>{p.icon}</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: p.color }}>{p.label}</div>
            <div style={{ fontSize: 11, color: 'var(--navy-500)' }}>{p.tip}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            fontSize: 11, fontWeight: 700,
            background: p.color + '15', color: p.color,
            padding: '3px 10px', borderRadius: 12,
          }}>
            {hashtags.length} tags
          </span>
          <button
            onClick={copyAll}
            style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '5px 12px',
              borderRadius: 6, border: `1px solid ${p.border}`, cursor: 'pointer',
              fontSize: 12, fontWeight: 600, background: '#fff',
              color: copiedAll ? '#16a34a' : p.color,
              transition: 'all 0.15s',
            }}
          >
            {copiedAll ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy All</>}
          </button>
        </div>
      </div>

      {/* Hashtag List with Ranking Metrics */}
      <div style={{ padding: '0 18px' }}>
        {hashtags.map((item, i) => {
          // Normalize item if AI returned a string instead of object
          const hObj = typeof item === 'object' && item !== null ? item : { 
            tag: String(item), 
            rank: i + 1, 
            posts: 'High Volume', 
            impressions: 'Trending', 
            trend: 'stable' 
          };

          const isCopied = copiedIdx === i;

          return (
            <div 
              key={i} 
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 0',
                borderBottom: i < hashtags.length - 1 ? '1px solid var(--navy-100)' : 'none',
                gap: 12,
                flexWrap: 'wrap'
              }}
            >
              {/* Rank and Tag Info */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: '220px' }}>
                <span style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: hObj.rank === 1 ? '#fef9c3' : hObj.rank <= 3 ? 'var(--accent-light)' : 'var(--navy-50)',
                  color: hObj.rank === 1 ? '#854d0e' : hObj.rank <= 3 ? 'var(--accent)' : 'var(--navy-500)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 700,
                  border: `1px solid ${hObj.rank === 1 ? '#fde68a' : hObj.rank <= 3 ? '#bfdbfe' : 'var(--navy-200)'}`
                }}>
                  {hObj.rank}
                </span>

                <button
                  onClick={() => copyOne(hObj.tag, i)}
                  style={{
                    border: 'none',
                    background: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: 600,
                    color: p.color,
                    textAlign: 'left',
                    fontFamily: 'monospace',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                  title="Click to copy tag"
                >
                  {hObj.tag}
                  {isCopied ? (
                    <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                      <Check size={11} /> Copied
                    </span>
                  ) : (
                    <Copy size={11} style={{ color: 'var(--navy-300)', opacity: 0.6 }} />
                  )}
                </button>
              </div>

              {/* Trend Panel */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12, color: 'var(--navy-600)', flexWrap: 'wrap' }}>
                {hObj.trend && (
                  <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                    padding: '2px 8px',
                    borderRadius: 12,
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    background: hObj.trend === 'rising' || hObj.trend === 'active' ? '#dcfce7' : '#f1f5f9',
                    color: hObj.trend === 'rising' || hObj.trend === 'active' ? '#166534' : 'var(--navy-500)',
                  }}>
                    <TrendingUp size={10} />
                    {hObj.trend}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function HashtagsPage() {
  const [topic,    setTopic]    = useState('');
  const [selected, setSelected] = useState(PLATFORMS.map(p => p.id)); // all selected
  const [loading,  setLoading]  = useState(false);
  const [results,  setResults]  = useState(null); // { platform: [{tag, rank, posts, impressions, trend}] }
  const [serpUsed, setSerpUsed] = useState(false);

  function togglePlatform(id) {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }

  async function handleGenerate() {
    const t = topic.trim();
    if (!t) { toast.error('Enter a topic or paste your content/caption.'); return; }
    if (selected.length === 0) { toast.error('Select at least one platform.'); return; }

    const { groqApiKey, serpApiKey } = getSettings();
    if (!groqApiKey) { toast.error('Set your Groq API key in Settings.'); return; }

    setLoading(true);
    setResults(null);
    setSerpUsed(false);

    let serpContext = null;

    // ── Optional: 1 SerpApi call to get real trending context (free tier friendly) ──
    if (serpApiKey) {
      try {
        const data = await callSerpApi({
          apiKey: serpApiKey,
          query: `trending ${t} content ${new Date().getFullYear()}`,
          engine: 'google',
          num: 5,
        });
        if (data.items?.length) {
          serpContext = data.items
            .slice(0, 5)
            .map(r => `• ${r.title}: ${r.snippet}`)
            .join('\n');
          setSerpUsed(true);
        }
      } catch {
        // SerpApi optional — continue without it
      }
    }

    try {
      const raw = await callGroq({
        apiKey: groqApiKey,
        systemPrompt: 'You are a social media expert. Return only valid JSON matching the schema, no markdown.',
        userMessage: buildPrompt(t, selected, serpContext),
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

      if (!parsed || typeof parsed !== 'object') {
        toast.error('AI returned unexpected format. Try again.');
        return;
      }

      // Normalise values (make sure tag is correct, rank is integer)
      const normalised = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (Array.isArray(v)) {
          normalised[k] = v.map((item, idx) => {
            if (typeof item === 'string') {
              return {
                tag: item.startsWith('#') ? item : `#${item}`,
                rank: idx + 1,
                posts: 'N/A',
                users: 'N/A',
                impressions: 'Trending',
                trend: 'stable'
              };
            } else if (item && typeof item === 'object') {
              const tagStr = String(item.tag || item.hashtag || '');
              return {
                tag: tagStr.startsWith('#') ? tagStr : `#${tagStr}`,
                rank: Number(item.rank || idx + 1),
                posts: item.posts || item.volume || 'High',
                users: item.users || item.user_count || item.creators || 'Active Users',
                impressions: item.impressions || item.reach || 'Trending',
                trend: String(item.trend || 'stable').toLowerCase()
              };
            }
            return null;
          }).filter(Boolean);
        }
      }

      setResults(normalised);
      const total = Object.values(normalised).flat().length;
      toast.success(`${total} hashtags generated across ${Object.keys(normalised).length} platforms based on current trends.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  function copyEverything() {
    if (!results) return;
    const lines = Object.entries(results).map(([platform, tags]) => {
      const p = PLATFORMS.find(x => x.id === platform);
      const tagsStr = tags.map(t => t.tag).join(' ');
      return `${p?.label || platform}:\n${tagsStr}`;
    });
    navigator.clipboard.writeText(lines.join('\n\n')).catch(() => {});
    toast.success('All hashtags copied to clipboard!');
  }

  const totalTags = results ? Object.values(results).flat().length : 0;

  return (
    <>
      <div className="page-header">
        <h1>Trending Hashtags</h1>
        <p>Platform-wise hashtag suggestions based on your topic — LinkedIn, Instagram, YouTube & more.</p>
      </div>
      <div className="page-body">

        {/* Input card */}
        <div className="card">
          <div className="card-title">
            <Hash size={15} /> Topic / Caption
          </div>

          <div className="form-group">
            <label htmlFor="hashtag-topic">
              Enter your topic, paste your caption, or describe what your content is about
            </label>
            <textarea
              id="hashtag-topic"
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder={`Examples:\n• "B2B SaaS product launch for CFOs"\n• "Travel photography in Rajasthan"\n• My blog is about AI trends in manufacturing for operations leaders`}
              style={{ minHeight: 110 }}
            />
          </div>

          {/* Platform selector */}
          <div className="form-group" style={{ marginBottom: 20 }}>
            <label>Select Platforms</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {PLATFORMS.map(p => {
                const active = selected.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => togglePlatform(p.id)}
                    style={{
                      padding: '6px 14px', borderRadius: 20, fontSize: 13,
                      fontWeight: 600, cursor: 'pointer', border: '2px solid',
                      background: active ? p.color : '#fff',
                      color: active ? '#fff' : p.color,
                      borderColor: p.color,
                      transition: 'all 0.15s',
                      display: 'flex', alignItems: 'center', gap: 5,
                    }}
                    title={p.tip}
                  >
                    <span>{p.icon}</span> {p.label}
                  </button>
                );
              })}
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              {selected.length} platform{selected.length !== 1 ? 's' : ''} selected ·
              Click to toggle
            </p>
          </div>

          {/* Generate button */}
          <div className="flex-row">
            <button
              className="btn btn-primary btn-lg"
              onClick={handleGenerate}
              disabled={loading}
              id="generate-hashtags-btn"
            >
              {loading
                ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Generating…</>
                : <><Sparkles size={16} /> Generate Hashtags</>}
            </button>

            {results && (
              <button className="btn btn-secondary" onClick={copyEverything}>
                <Copy size={14} /> Copy All Platforms
              </button>
            )}

            {results && (
              <button className="btn btn-ghost btn-sm" onClick={() => { setResults(null); setTopic(''); }}>
                <RefreshCw size={13} /> Reset
              </button>
            )}
          </div>

          {/* SerpApi context indicator */}
          {serpUsed && (
            <div style={{
              marginTop: 12, fontSize: 12, color: 'var(--success)',
              display: 'flex', alignItems: 'center', gap: 5,
            }}>
              <span>✅</span>
              Real-time search context used via SerpApi (1 credit)
            </div>
          )}
          {!serpUsed && !loading && results && (
            <div style={{ marginTop: 12, fontSize: 12, color: 'var(--navy-400)' }}>
              💡 Add SerpApi key in Settings for real-time trending context
            </div>
          )}
        </div>

        {loading && (
          <div className="loading-overlay">
            <span className="spinner spinner-dark" />
            Generating platform-specific trending hashtags…
          </div>
        )}

        {/* Results */}
        {results && !loading && (
          <div style={{ marginTop: 24 }}>
            <div className="flex-between mb-16">
              <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--navy-800)' }}>
                Hashtags for: <em>"{topic.slice(0, 60)}{topic.length > 60 ? '…' : ''}"</em>
              </h2>
              <span className="tag">{totalTags} total tags</span>
            </div>

            {/* Render in PLATFORMS order */}
            {PLATFORMS
              .filter(p => results[p.id]?.length > 0)
              .map(p => (
                <PlatformHashtagCard
                  key={p.id}
                  platform={p.id}
                  hashtags={results[p.id]}
                />
              ))}

            {/* Any extra platforms returned by AI not in our list */}
            {Object.entries(results)
              .filter(([k]) => !PLATFORMS.find(p => p.id === k))
              .map(([k, tags]) => (
                <PlatformHashtagCard key={k} platform={k} hashtags={tags} />
              ))}

            <div style={{
              marginTop: 16, padding: '14px 18px',
              background: 'var(--accent-subtle)', border: '1px solid #bfdbfe',
              borderRadius: 'var(--radius-lg)', fontSize: 13, color: 'var(--navy-600)',
            }}>
              💡 <strong>Pro tip:</strong> Click any hashtag pill to copy it individually,
              or use "Copy All" per platform. Refresh occasionally for updated suggestions.
            </div>
          </div>
        )}

        {!results && !loading && (
          <div className="empty-state" style={{ marginTop: 32 }}>
            <div className="empty-state-icon">
              <Hash size={24} />
            </div>
            <h3>No hashtags yet</h3>
            <p>
              Enter your topic or caption above, select platforms,
              and click "Generate Hashtags" to get AI-curated, platform-specific trending hashtags.
            </p>
          </div>
        )}

      </div>
    </>
  );
}
