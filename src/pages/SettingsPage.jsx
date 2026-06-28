import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Key, Search, CheckCircle, XCircle, Save, Eye, EyeOff, ExternalLink } from 'lucide-react';
import { getSettings, saveSettings, callGroq, callSerpApi } from '../utils/api';

function StatusBadge({ status }) {
  if (!status) return null;
  if (status === 'testing') return (
    <span className="status-badge warning">
      <span className="spinner spinner-dark" style={{ width: 12, height: 12, borderWidth: 2 }} />
      Testing…
    </span>
  );
  if (status === 'success') return (
    <span className="status-badge success">
      <CheckCircle size={12} /> Connected
    </span>
  );
  return (
    <span className="status-badge error">
      <XCircle size={12} /> Failed
    </span>
  );
}

function PasswordField({ id, value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        style={{ paddingRight: 38 }}
      />
      <button
        type="button"
        onClick={() => setShow(s => !s)}
        style={{
          position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--navy-400)', display: 'flex', alignItems: 'center',
        }}
        title={show ? 'Hide' : 'Show'}
      >
        {show ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [groqKey,      setGroqKey]      = useState('');
  const [serpKey,      setSerpKey]      = useState('');
  const [groqStatus,   setGroqStatus]   = useState(null);
  const [serpStatus,   setSerpStatus]   = useState(null);

  useEffect(() => {
    const s = getSettings();
    setGroqKey(s.groqApiKey);
    setSerpKey(s.serpApiKey);
  }, []);

  function handleSave() {
    saveSettings({
      groqApiKey: groqKey,
      serpApiKey: serpKey,
    });
    toast.success('Settings saved!');
  }

  async function testGroq() {
    if (!groqKey) { toast.error('Enter a Groq API key first.'); return; }
    setGroqStatus('testing');
    try {
      await callGroq({
        apiKey: groqKey,
        systemPrompt: 'You are a helpful assistant.',
        userMessage: 'Reply with the single word: ok',
      });
      setGroqStatus('success');
      toast.success('Groq API connected!');
    } catch (e) {
      setGroqStatus('error');
      toast.error(`Groq: ${e.message}`);
    }
  }

  async function testSerp() {
    if (!serpKey) { toast.error('Enter a SerpApi key first.'); return; }
    setSerpStatus('testing');
    try {
      await callSerpApi({ apiKey: serpKey, query: 'test', engine: 'google', num: 1 });
      setSerpStatus('success');
      toast.success('SerpApi connected!');
    } catch (e) {
      setSerpStatus('error');
      toast.error(`SerpApi: ${e.message}`);
    }
  }

  return (
    <>
      <div className="page-header">
        <h1>Settings</h1>
        <p>Configure your API keys. All keys are stored locally in your browser.</p>
      </div>
      <div className="page-body">

        {/* Groq Config */}
        <div className="card">
          <div className="card-title">
            <Key size={15} />
            Groq API — AI Analysis
          </div>
          <div className="form-group">
            <label htmlFor="groq-key">API Key</label>
            <PasswordField
              id="groq-key"
              value={groqKey}
              onChange={e => setGroqKey(e.target.value)}
              placeholder="gsk_…"
            />
            <p className="hint">
              Get your free key →{' '}
              <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                console.groq.com/keys
              </a>
            </p>
          </div>
          <div className="form-group">
            <label>Model</label>
            <input type="text" value="llama-3.3-70b-versatile" readOnly
              style={{ background: 'var(--navy-50)', color: 'var(--navy-500)' }} />
          </div>
          <div className="api-test-row">
            <button className="btn btn-secondary" onClick={testGroq} disabled={groqStatus === 'testing'}>
              {groqStatus === 'testing'
                ? <><span className="spinner spinner-dark" style={{ width: 14, height: 14, borderWidth: 2 }} /> Testing…</>
                : 'Test Connection'}
            </button>
            <StatusBadge status={groqStatus} />
          </div>
        </div>

        {/* SerpApi Config */}
        <div className="card">
          <div className="card-title">
            <Search size={15} />
            SerpApi — Multi-Engine Search
          </div>

          {/* Engine chips */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
            {[
              { label: 'Google',     color: '#4285F4' },
              { label: 'Bing',       color: '#008373' },
              { label: 'DuckDuckGo', color: '#DE5833' },
              { label: 'Yahoo',      color: '#6001D2' },
            ].map(e => (
              <span key={e.label} style={{
                padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                background: e.color + '18', color: e.color, border: `1px solid ${e.color}40`,
              }}>{e.label}</span>
            ))}
          </div>

          <div className="form-group">
            <label htmlFor="serp-key">API Key</label>
            <PasswordField
              id="serp-key"
              value={serpKey}
              onChange={e => setSerpKey(e.target.value)}
              placeholder="your-serpapi-key…"
            />
            <p className="hint">
              Free: 100 searches/month →{' '}
              <a href="https://serpapi.com/manage-api-key" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                serpapi.com/manage-api-key
              </a>
            </p>
          </div>

          {/* What you get */}
          <div style={{
            background: 'var(--navy-50)', border: '1px solid var(--navy-200)',
            borderRadius: 'var(--radius-lg)', padding: '14px 18px', marginBottom: 16,
          }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--navy-700)', marginBottom: 8 }}>
              What SerpApi gives you (vs Google Custom Search):
            </p>
            <ul style={{ fontSize: 13, color: 'var(--navy-600)', paddingLeft: 18, lineHeight: 2 }}>
              <li>✅ <strong>Exact rank position</strong> for each result (#1, #2, #3…)</li>
              <li>✅ <strong>4 search engines</strong> — Google, Bing, DuckDuckGo, Yahoo</li>
              <li>✅ Featured snippets + People Also Ask</li>
              <li>✅ Related searches for keyword ideas</li>
            </ul>
          </div>

          <div className="api-test-row">
            <button className="btn btn-secondary" onClick={testSerp} disabled={serpStatus === 'testing'}>
              {serpStatus === 'testing'
                ? <><span className="spinner spinner-dark" style={{ width: 14, height: 14, borderWidth: 2 }} /> Testing…</>
                : 'Test Connection'}
            </button>
            <StatusBadge status={serpStatus} />
          </div>
        </div>



        {/* Save */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
          <button className="btn btn-primary btn-lg" onClick={handleSave}>
            <Save size={16} /> Save Settings
          </button>
        </div>

        {/* Security note */}
        <div className="card" style={{ marginTop: 20, background: 'var(--accent-subtle)', border: '1px solid #bfdbfe' }}>
          <div className="card-title" style={{ marginBottom: 8 }}>
            <span style={{ color: 'var(--accent)' }}>ℹ</span> Security Note
          </div>
          <p className="text-sm text-muted">
            API keys are stored in your browser's{' '}
            <code className="font-mono" style={{ background: 'var(--navy-100)', padding: '1px 5px', borderRadius: 3 }}>
              localStorage
            </code>. All API calls are made directly from your browser — no server involved.
          </p>
        </div>

      </div>
    </>
  );
}
