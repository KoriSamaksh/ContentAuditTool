import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  FileText, AlertTriangle, MessageSquare, Zap,
  CheckCircle, BookOpen, ChevronDown, ChevronUp,
} from 'lucide-react';
import { getSettings, callGroq, parseJsonResponse } from '../utils/api';

// ─── System prompt for auditing content briefs / Slack requests ───────────
const BRIEF_SYSTEM_PROMPT = `You are a world-class B2B content director. You are auditing a content brief or copywriting request (often pasted from Slack or email) from a colleague (e.g. Rohan). Vague requests lead to poor content. You need to analyze the request and return a JSON object containing exactly 3 structural problems with the brief and exactly 3 clarifying questions to ask them.

Return strictly a JSON object with this exact structure:
{
  "problems": [
    {
      "title": "e.g. Vague audience",
      "detail": "e.g. \\"business people\\" doesn't say whether the reader is a CFO, COO, or Ops Head; each cares about different things in a dashboard update."
    }
  ],
  "questions": [
    "Question 1...",
    "Question 2...",
    "Question 3..."
  ]
}

Ensure your problems and questions are highly realistic, professional, and matching the example style:
Example Problems:
- Vague audience — "business people" doesn't say whether the reader is a CFO, COO, or Ops Head; each cares about different things in a dashboard update.
- No channel decision — "blog or LinkedIn or both" leaves the actual format undecided, which changes length, tone, and structure entirely.
- No SEO direction — says "good for SEO" but gives no target keyword or search intent to write toward.

Example Clarifying Questions:
- "Is the primary reader the CFO, COO, or Ops Head for this dashboard update — they each care about different things?"
- "Should this be a blog post, a LinkedIn post, or both — they need different lengths and structures?"
- "Is there a specific keyword we're targeting, or should I choose one based on research?"

Return ONLY the raw JSON object. No markdown, no explanation outside the JSON.`;

// ─── System prompt: returns content issues, grammar issues, and a cohesive rewrite ───────────
const SYSTEM_PROMPT = `You are a world-class B2B content strategist auditing copy for senior executive decision makers (CFOs, COOs, Operations Heads). These readers are highly skeptical, busy, and quick to bounce or scroll past typical low-effort vendor content.

IMPORTANT: Do not limit your analysis to social-media "scroll-past" framing alone. For long-form content like blog posts, prioritize finding the SINGLE most damaging paragraph that alienates the target executive reader through technical depth or jargon, even if it is not a list or checklist. If such a jargon-heavy paragraph exists in the text, it MUST be included as one of the flagged issues — do not skip it in favor of softer issues like vague phrasing.

Analyze the content and return a JSON object with this exact structure:
{
  "content_issues": [
    {
      "issue_type": "vendor-signal-opening" | "feature-checklist" | "hashtag-stuffing" | "trust-gap-cta" | "engineering-jargon",
      "quoted_line": "exact line or paragraph from user text",
      "buyer_reflex": "vivid 2-3 sentence psychological response detailing the internal monologue",
      "fix_in_buyer_language": "exactly ONE short sentence rewrite of the line"
    }
  ],
  "grammar_issues": [
    {
      "quoted_text": "...",
      "error_type": "grammar" | "spelling" | "punctuation" | "word choice" | "sentence structure" | "tense inconsistency" | "passive voice",
      "correction": "...",
      "explanation": "...",
      "better_version": "..."
    }
  ],
  "synthesized_rewrite": "A cohesive LinkedIn post of max 120 words and exactly 2 hashtags synthesizing all the content issue fixes into one flowing narrative."
}

CRITICAL RULES FOR ANALYSIS AND FIELDS:
1. For "issue_type", only use these 5 categories, but interpret them for both short-form and long-form audits:
   - "vendor-signal-opening": Flags lines opening with "Excited to share", product names, or self-congratulatory vendor announcements.
   - "feature-checklist": Flags bullet checkmarks, lists of features, or spec sheet structures.
   - "hashtag-stuffing": Flags ending posts with generic hashtags (e.g. #Innovation, #DigitalTransformation, #AI).
   - "trust-gap-cta": Flags premature CTAs like "schedule a demo", "try for free", or "talk to sales" before value is built.
   - "engineering-jargon": Flags any paragraph dense with technical/engineering terminology aimed at a non-technical reader — specifically model names, architecture terms, data pipeline terms, or implementation details (e.g. "Random Forest classifiers", "REST APIs", "ETL pipeline", "neural network architectures", "gradient boosting"). This applies even if the paragraph isn't a feature checklist — a single dense paragraph explaining HOW the technology works, rather than WHAT it does for the business, qualifies. This is one of the most damning issues in long-form B2B content and must be prioritized if present.

2. For "buyer_reflex": You MUST write a detailed, 2-3 sentence description of the buyer's internal monologue and psychological response. 
   - BAD (Do NOT write): "The buyer scrolls past due to perceived self-promotion" or "This is too technical."
   - GOOD (Write like this): "A burned CFO reads 'Excited to share' and immediately thinks: 'This is just another vendor talking about themselves. I've scrolled past five of these already this morning. Skip.' She has zero interest in vendor updates."

3. For "fix_in_buyer_language" & "synthesized_rewrite":
   - Each "fix_in_buyer_language" must be exactly ONE sentence, suitable for a LinkedIn post under 120 words total when combined.
   - BANNED PHRASES: Do NOT use "competitive edge", "cutting-edge", "innovative", "operational efficiency", "improved risk posture", "streamline processes", "drive growth", "leverage", or "maximize ROI".
   - SCENARIO SINGULARITY: Lock in exactly ONE consistent example scenario (one company, one industry, one specific number, e.g. a $150,000 inventory discrepancy in a logistics company) at the start of your audit, and reuse this EXACT same scenario/number in every fix_in_buyer_language and in the synthesized_rewrite. Do NOT introduce different numbers or industries.
   - The "synthesized_rewrite" must be a single coherent post (max 120 words, max 2 hashtags) flowing naturally using that locked-in scenario.

4. For "grammar_issues":
   - Only flag high-quality readability and grammatical errors. STRICTLY FORBIDDEN: Do not flag regional spelling variations (e.g., UK "utilises" vs US "utilizes" is NOT an error). Do not include minor, subjective comma nitpicks.

Return ONLY the raw JSON object. No markdown, no explanation outside the JSON.`;

// ─── Issue type meta ──────────────────────────────────────────────────────────
const CONTENT_TYPE_META = {
  'vendor-signal':      { label: 'Vendor Signal Hook', cls: 'issue-type-weak-proof',  icon: AlertTriangle },
  'feature-checklist':  { label: 'Spec Sheet Structure', cls: 'issue-type-generic',   icon: MessageSquare },
  'hashtag-stuffing':   { label: 'Hashtag Stuffing',     cls: 'issue-type-cta',       icon: Zap },
  'trust-gap':          { label: 'Trust Gap CTA',        cls: 'issue-type-generic',   icon: AlertTriangle },
  'engineering-jargon': { label: 'Jargon Register',      cls: 'issue-type-audience',  icon: AlertTriangle },
};

const GRAMMAR_TYPE_META = {
  'grammar':             { color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  'spelling':            { color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  'punctuation':         { color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
  'word choice':         { color: '#0891b2', bg: '#ecfeff', border: '#a5f3fc' },
  'sentence structure':  { color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  'tense inconsistency': { color: '#db2777', bg: '#fdf2f8', border: '#fbcfe8' },
  'passive voice':       { color: '#64748b', bg: 'var(--navy-100)', border: 'var(--navy-300)' },
};

function getContentMeta(issueType) {
  const key = (issueType || '').toLowerCase();
  for (const [k, v] of Object.entries(CONTENT_TYPE_META)) {
    if (key.includes(k)) return v;
  }
  return { label: issueType, cls: 'issue-type-default', icon: FileText };
}

function getGrammarMeta(errorType) {
  const key = (errorType || '').toLowerCase();
  return GRAMMAR_TYPE_META[key] || GRAMMAR_TYPE_META['grammar'];
}

// ─── Content Issue Card ───────────────────────────────────────────────────────
function ContentIssueCard({ issue, index }) {
  const meta = getContentMeta(issue.issue_type);
  const Icon = meta.icon;
  
  // Robust schema fallback
  const whyTheyScroll = issue.buyer_reflex || issue.why_it_fails || '';
  const rewriteFix = issue.fix_in_buyer_language || issue.suggested_fix || '';

  return (
    <div className="analysis-issue-card" id={`content-issue-${index}`}>
      <div className="issue-header">
        <span className={`issue-type-badge ${meta.cls}`}>{meta.label}</span>
        <Icon size={14} style={{ color: 'var(--navy-500)', marginLeft: 'auto' }} />
      </div>
      <div className="issue-body">
        {issue.quoted_line && (
          <div className="issue-quoted">"{issue.quoted_line}"</div>
        )}
        <div className="issue-row">
          <div className="issue-row-label">Why they scroll past</div>
          <div className="issue-row-value">{whyTheyScroll}</div>
        </div>
        <div className="issue-row">
          <div className="issue-row-label">Rewrite in buyer language</div>
          <div className="issue-fix">{rewriteFix}</div>
        </div>
      </div>
    </div>
  );
}

// ─── Grammar Issue Card ───────────────────────────────────────────────────────
function GrammarIssueCard({ issue, index }) {
  const [open, setOpen] = useState(false);
  const m = getGrammarMeta(issue.error_type);
  return (
    <div
      id={`grammar-issue-${index}`}
      style={{
        border: `1px solid ${m.border}`,
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        marginBottom: 10,
      }}
    >
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
          padding: '12px 18px', background: m.bg, border: 'none',
          cursor: 'pointer', textAlign: 'left',
        }}
      >
        <span style={{
          padding: '3px 10px', borderRadius: 20, fontSize: 11,
          fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em',
          background: m.color + '20', color: m.color, flexShrink: 0,
        }}>
          {issue.error_type || 'Grammar'}
        </span>
        <span style={{ fontSize: 13, color: 'var(--navy-700)', flex: 1, fontStyle: 'italic' }}>
          "{issue.quoted_text?.slice(0, 80)}{issue.quoted_text?.length > 80 ? '…' : ''}"
        </span>
        {open ? <ChevronUp size={15} style={{ color: 'var(--navy-400)', flexShrink: 0 }} />
               : <ChevronDown size={15} style={{ color: 'var(--navy-400)', flexShrink: 0 }} />}
      </button>

      {/* Body */}
      {open && (
        <div style={{ padding: '16px 18px', background: '#fff', borderTop: `1px solid ${m.border}` }}>
          {/* Original */}
          <div style={{ marginBottom: 12 }}>
            <div className="issue-row-label">Original text</div>
            <div className="issue-quoted" style={{ borderLeftColor: m.color }}>
              "{issue.quoted_text}"
            </div>
          </div>

          {/* Explanation */}
          <div style={{ marginBottom: 12 }}>
            <div className="issue-row-label">What's wrong</div>
            <div className="issue-row-value">{issue.explanation}</div>
          </div>

          {/* Correction */}
          <div style={{ marginBottom: 12 }}>
            <div className="issue-row-label">Correction</div>
            <div style={{
              background: '#f0fdf4', border: '1px solid #bbf7d0',
              borderRadius: 'var(--radius-sm)', padding: '10px 14px',
              fontSize: 14, color: '#15803d', lineHeight: 1.5, fontWeight: 500,
            }}>
              ✓ {issue.correction}
            </div>
          </div>

          {/* Better version */}
          {issue.better_version && issue.better_version !== issue.correction && (
            <div>
              <div className="issue-row-label">Better version</div>
              <div style={{
                background: '#eff6ff', border: '1px solid #bfdbfe',
                borderRadius: 'var(--radius-sm)', padding: '10px 14px',
                fontSize: 14, color: '#1e40af', lineHeight: 1.6,
                fontStyle: 'italic',
              }}>
                "{issue.better_version}"
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Section Tab ──────────────────────────────────────────────────────────────
function SectionTab({ label, count, active, onClick, color }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '8px 20px', borderRadius: 8, fontSize: 14, fontWeight: 600,
        cursor: 'pointer', border: '2px solid',
        background: active ? color : '#fff',
        color: active ? '#fff' : color,
        borderColor: color,
        transition: 'all 0.15s',
        display: 'flex', alignItems: 'center', gap: 8,
      }}
    >
      {label}
      <span style={{
        background: active ? 'rgba(255,255,255,0.25)' : color + '20',
        color: active ? '#fff' : color,
        padding: '1px 7px', borderRadius: 12, fontSize: 12, fontWeight: 700,
      }}>
        {count}
      </span>
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AnalyzePage() {
  const [content, setContent]         = useState('');
  const [loading, setLoading]         = useState(false);
  const [results, setResults]         = useState(null); // { auditMode: 'content'|'brief', ... }
  const [activeTab, setActiveTab]     = useState('content');
  const [auditMode, setAuditMode]     = useState('content');

  function handleModeChange(mode) {
    setAuditMode(mode);
    setResults(null);
    setContent('');
  }

  async function handleAnalyze() {
    const text = content.trim();
    if (!text) { toast.error('Paste some text to analyze.'); return; }
    if (auditMode === 'content' && text.split(/\s+/).length < 15) { 
      toast.error('Please paste at least a few sentences.'); 
      return; 
    }

    const { groqApiKey } = getSettings();
    if (!groqApiKey) { toast.error('Set your Groq API key in Settings.'); return; }

    setLoading(true);
    setResults(null);
    try {
      const raw = await callGroq({
        apiKey: groqApiKey,
        systemPrompt: auditMode === 'brief' ? BRIEF_SYSTEM_PROMPT : SYSTEM_PROMPT,
        userMessage: auditMode === 'brief'
          ? `Audit this copywriting request or Slack brief:\n\n${text}`
          : `Audit this content for both B2B executive fit AND grammar/language issues:\n\n${text}`,
      });

      let parsed;
      try {
        parsed = parseJsonResponse(raw);
      } catch {
        // Try to extract JSON object from response
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          try { parsed = JSON.parse(match[0]); } catch { parsed = null; }
        }
      }

      if (auditMode === 'brief') {
        if (!parsed || !parsed.problems || !parsed.questions) {
          toast.error('AI returned unexpected format. Try again.');
          console.error('Raw:', raw);
          return;
        }
        setResults({
          auditMode: 'brief',
          problems: Array.isArray(parsed.problems) ? parsed.problems : [],
          questions: Array.isArray(parsed.questions) ? parsed.questions : []
        });
        toast.success('Slack brief request analyzed successfully!');
      } else {
        if (!parsed || (!parsed.content_issues && !parsed.grammar_issues)) {
          toast.error('AI returned unexpected format. Try again.');
          console.error('Raw:', raw);
          return;
        }

        const r = {
          auditMode: 'content',
          content_issues: Array.isArray(parsed.content_issues) ? parsed.content_issues : [],
          grammar_issues: Array.isArray(parsed.grammar_issues) ? parsed.grammar_issues : [],
          synthesized_rewrite: parsed.synthesized_rewrite || '',
        };
        setResults(r);

        const total = r.content_issues.length + r.grammar_issues.length;
        if (total === 0) {
          toast('Content looks great! No issues found.', { icon: '✅' });
        } else {
          toast.success(`Found ${r.content_issues.length} content + ${r.grammar_issues.length} grammar issues.`);
          // Default to whichever tab has more issues
          setActiveTab(r.grammar_issues.length >= r.content_issues.length ? 'grammar' : 'content');
        }
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

  return (
    <>
      <div className="page-header">
        <h1>Content & Brief Analysis</h1>
        <p>Audit drafts for executive fit, or audit vague Slack briefs/requests for clarity.</p>
      </div>
      <div className="page-body">

        {/* Audit Mode Selector tabs */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <button
            className={`btn ${auditMode === 'content' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => handleModeChange('content')}
            style={{ borderRadius: 20, padding: '8px 18px', fontSize: 13 }}
            id="audit-mode-content-btn"
          >
            ✍️ Audit Content Draft
          </button>
          <button
            className={`btn ${auditMode === 'brief' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => handleModeChange('brief')}
            style={{ borderRadius: 20, padding: '8px 18px', fontSize: 13 }}
            id="audit-mode-brief-btn"
          >
            💬 Audit Slack Brief / Request
          </button>
        </div>

        {/* Input card */}
        <div className="card">
          <div className="card-title">
            <FileText size={15} /> 
            {auditMode === 'brief' ? "Paste Slack Brief / Request to Audit" : "Paste Content to Audit"}
          </div>
          <div className="form-group">
            <label htmlFor="content-input">
              {auditMode === 'brief' 
                ? "Paste the copywriting task request, email, or Slack prompt you received"
                : "Blog post, LinkedIn caption, article — any B2B copy"}
            </label>
            <textarea
              id="content-input"
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder={auditMode === 'brief' 
                ? `e.g. "Hey, can you write something for business people about our new dashboard update? Make sure it's good for SEO. Maybe write a blog or LinkedIn or both."`
                : `Paste your content here…\n\nExample:\n"In today's fast-paced business landscape, leveraging cutting-edge AI solutions is more important then ever. Our platform helps companies achieve there goals faster and more efficiently."`}
              style={{ minHeight: 180 }}
            />
            <div className="flex-between" style={{ marginTop: 6 }}>
              <p className="hint">{wordCount} words</p>
              <div style={{ display: 'flex', gap: 6 }}>
                {auditMode === 'brief' ? (
                  <span className="hint">✓ Vague Brief Check</span>
                ) : (
                  <>
                    <span className="hint">✓ B2B Audit</span>
                    <span className="hint">·</span>
                    <span className="hint">✓ Grammar Check</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex-row">
            <button
              className="btn btn-primary"
              onClick={handleAnalyze}
              disabled={loading}
              id="analyze-btn"
            >
              {loading ? (
                <><span className="spinner" style={{ width: 14, height: 14 }} /> Analyzing…</>
              ) : auditMode === 'brief' ? (
                <><FileText size={14} /> Analyze Slack Brief</>
              ) : (
                <><FileText size={14} /> Analyze Content Draft</>
              )}
            </button>
          </div>
        </div>

        {loading && (
          <div className="loading-overlay">
            <span className="spinner spinner-dark" />
            {auditMode === 'brief' 
              ? "Deconstructing brief and composing questions..."
              : "Running B2B audit + grammar check…"}
          </div>
        )}

        {results && !loading && results.auditMode === 'brief' && (
          <div style={{ marginTop: 24, display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
            {/* Problems list */}
            <div className="card">
              <div className="card-title" style={{ color: '#dc2626', display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertTriangle size={15} /> 3 Problems with Rohan's brief
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {results.problems.map((p, i) => (
                  <div key={i} style={{ padding: '12px 16px', borderLeft: '4px solid #dc2626', background: '#fef2f2', borderRadius: '0 var(--radius-md) var(--radius-md) 0' }}>
                    <strong style={{ display: 'block', marginBottom: 4, color: '#991b1b', fontSize: 13 }}>{p.title}</strong>
                    <span style={{ fontSize: 13, color: '#7f1d1d' }}>{p.detail}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Questions list */}
            <div className="card" style={{ background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div className="card-title" style={{ color: '#065f46', marginBottom: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MessageSquare size={15} /> 3 Clarifying questions for Rohan
                </div>
                <button
                  onClick={() => {
                    const questionsText = results.questions.map((q, idx) => `${idx + 1}. "${q}"`).join('\n');
                    navigator.clipboard.writeText(questionsText);
                    toast.success('Clarifying questions copied to clipboard!');
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ background: '#fff', borderColor: '#a7f3d0', color: '#065f46' }}
                >
                  Copy Questions
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {results.questions.map((q, i) => (
                  <div key={i} style={{ padding: '12px 14px', background: '#fff', borderRadius: 'var(--radius-md)', border: '1px solid #d1fae5', fontStyle: 'italic', fontSize: 13, color: '#047857', lineHeight: 1.5 }}>
                    "{q}"
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {results && !loading && results.auditMode === 'content' && (
          <div style={{ marginTop: 24 }}>

            {/* Tab switcher */}
            <div className="flex-row mb-16" style={{ flexWrap: 'wrap', gap: 10 }}>
              <SectionTab
                label="Content Issues"
                count={results.content_issues.length}
                active={activeTab === 'content'}
                onClick={() => setActiveTab('content')}
                color="#2563eb"
              />
              <SectionTab
                label="Grammar & Language"
                count={results.grammar_issues.length}
                active={activeTab === 'grammar'}
                onClick={() => setActiveTab('grammar')}
                color="#dc2626"
              />
            </div>

            {/* Content Issues tab */}
            {activeTab === 'content' && (
              <>
                {results.synthesized_rewrite && (
                  <div className="card" style={{
                    background: '#f5f3ff', border: '1px solid #ddd6fe',
                    borderRadius: 'var(--radius-lg)', padding: '20px', marginBottom: 20,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        <Zap size={14} /> Synthesized B2B Post Suggestion
                      </div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(results.synthesized_rewrite);
                          toast.success('Synthesized post copied to clipboard!');
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '3px 8px', fontSize: 11, background: '#fff', borderColor: '#ddd6fe' }}
                      >
                        Copy Post
                      </button>
                    </div>
                    <p style={{ fontSize: 14, color: 'var(--navy-800)', lineHeight: 1.6, fontStyle: 'italic', margin: 0 }}>
                      "{results.synthesized_rewrite}"
                    </p>
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, fontSize: 11, color: 'var(--navy-500)' }}>
                      <span>Word Count: <strong>{results.synthesized_rewrite.split(/\s+/).filter(Boolean).length}</strong> (max 120)</span>
                      <span>·</span>
                      <span>Hashtags: <strong>{(results.synthesized_rewrite.match(/#[a-zA-Z0-9_]+/g) || []).length}</strong> (max 2)</span>
                    </div>
                  </div>
                )}

                {results.content_issues.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon" style={{ background: 'var(--success-bg)' }}>
                      <CheckCircle size={24} style={{ color: 'var(--success)' }} />
                    </div>
                    <h3>No content issues!</h3>
                    <p>Content looks well-suited for B2B executive readership.</p>
                  </div>
                ) : (
                  results.content_issues.map((issue, i) => (
                    <ContentIssueCard key={i} issue={issue} index={i} />
                  ))
                )}
              </>
            )}

            {/* Grammar Issues tab */}
            {activeTab === 'grammar' && (
              <>
                {results.grammar_issues.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon" style={{ background: 'var(--success-bg)' }}>
                      <BookOpen size={24} style={{ color: 'var(--success)' }} />
                    </div>
                    <h3>No grammar issues!</h3>
                    <p>Language and grammar looks correct.</p>
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 13, color: 'var(--navy-500)', marginBottom: 12 }}>
                      Click any issue to expand the full correction.
                    </div>
                    {results.grammar_issues.map((issue, i) => (
                      <GrammarIssueCard key={i} issue={issue} index={i} />
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        )}

        {!results && !loading && (
          <div className="empty-state" style={{ marginTop: 32 }}>
            <div className="empty-state-icon">
              <FileText size={24} />
            </div>
            <h3>No analysis yet</h3>
            <p>
              {auditMode === 'brief'
                ? "Paste a Slack request/brief and click \"Analyze Slack Brief\" to identify vague parameters."
                : "Paste content and click \"Analyze Content Draft\" for B2B audit + full grammar check."}
            </p>
          </div>
        )}

      </div>
    </>
  );
}
