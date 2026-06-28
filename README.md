# 🔍 Content Audit Tool

> **AI-powered B2B content research and writing assistant** — search competitors, audit copy, extract keywords, generate hashtags, rewrite content, and create SEO outlines in one clean interface.

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/Groq-LLaMA_3.3_70B-F55036?style=for-the-badge&logo=meta&logoColor=white" />
  <img src="https://img.shields.io/badge/SerpApi-Multi--Engine-4CAF50?style=for-the-badge" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" />
</p>

---

## ✨ Features

| 🛠 Tool | What it does |
|---|---|
| 🔎 **Search** | Query Google, Bing, DuckDuckGo, or Yahoo via SerpApi and see rank-coloured SERP results |
| 📋 **Analyze** | Paste any content brief or copy — get AI-flagged issues and clarifying questions |
| 🏷 **Keywords** | Auto-suggest high-intent B2B keywords from live SERP context |
| #️⃣ **Hashtags** | Generate platform-tuned hashtags for LinkedIn, Instagram, Twitter & more |
| ✍️ **Rewrite** | Rewrite copy to pass executive-reader standards for each platform |
| 📑 **Outline** | Build an SEO-structured long-form outline from your topic and target keyword |
| ⚙️ **Settings** | Store your API keys locally (never sent to any server except the APIs) |

---

## 🚀 Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/your-username/content-audit-tool.git
cd content-audit-tool
npm install
```

### 2. Get Your API Keys

You'll need **two free API keys**:

- 🤖 **Groq** (AI engine) → [console.groq.com](https://console.groq.com) — free tier, very fast
- 🔍 **SerpApi** (search data) → [serpapi.com](https://serpapi.com) — 100 free searches/month

### 3. Run the Dev Server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and paste your keys in **Settings**.

---

## 📸 App Tour

### ⚙️ Settings
Enter your Groq and SerpApi keys. Keys are saved to `localStorage` — they never leave your browser except when calling the APIs directly.

### 🔎 Search
Pick a search engine (Google / Bing / DuckDuckGo / Yahoo), enter a topic, and see colour-coded rank results:
- 🥇 **Gold** = #1
- 🟢 **Green** = Top 3
- 🔵 **Blue** = Positions 4–7
- ⬜ **Grey** = 8+

Results power the Keywords and Outline pages automatically.

### 📋 Analyze
Paste any content brief (Slack message, email request, rough draft) to get:
- **3 structural problems** flagged with buyer psychology
- **3 clarifying questions** to ask the requester
- **Grammar & style issues** with corrections
- **A clean rewrite** in B2B executive language

### 🏷 Keywords
After running a Search, click **Suggest Keywords** to get 3 high-intent B2B search terms with rationale — ready to copy.

### #️⃣ Hashtags
Enter a topic and pick platforms. Get platform-optimised hashtags with reach/volume estimates for LinkedIn, Instagram, Twitter, Facebook, and YouTube.

### ✍️ Rewrite
Paste any post and select a platform. The AI rewrites it to pass strict executive-reader standards — removing vendor-speak, weak CTAs, and jargon.

### 📑 Outline
Enter a topic, target reader, and primary keyword. Get a full SEO-optimised H1/H2/H3 outline with search intent guidance — ready to hand to a writer.

---

## 🏗 Project Structure

```
content-audit-tool/
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── components/
│   │   └── Sidebar.jsx        # Navigation sidebar
│   ├── context/
│   │   └── AppContext.jsx     # Shared state (search results, keywords)
│   ├── pages/
│   │   ├── SettingsPage.jsx   # API key management
│   │   ├── SearchPage.jsx     # Multi-engine SERP search
│   │   ├── AnalyzePage.jsx    # Content brief auditor
│   │   ├── KeywordsPage.jsx   # Keyword suggester
│   │   ├── HashtagsPage.jsx   # Hashtag generator
│   │   ├── RewritePage.jsx    # Platform-aware rewriter
│   │   └── OutlinePage.jsx    # SEO outline builder
│   ├── utils/
│   │   └── api.js             # Groq + SerpApi helpers
│   ├── App.jsx
│   ├── App.css
│   ├── index.css
│   └── main.jsx
├── index.html
├── vite.config.js
└── package.json
```

---

## 🔧 Tech Stack

- **React 19** + **React Router v7** — SPA routing
- **Vite 8** — blazing-fast dev server and bundler
- **Groq API** — LLaMA 3.3 70B for all AI tasks (ultra-low latency)
- **SerpApi** — search results from Google, Bing, DuckDuckGo, Yahoo
- **Lucide React** — icon set
- **React Hot Toast** — notifications
- **oxlint** — fast Rust-based linter

---

## 🔑 Environment & API Keys

All keys are stored in **browser `localStorage`** — no `.env` file needed. They're only sent directly to Groq and SerpApi when you trigger an action.

| Key | Where to get it | Cost |
|---|---|---|
| Groq API Key | [console.groq.com/keys](https://console.groq.com/keys) | Free |
| SerpApi Key | [serpapi.com/manage-api-key](https://serpapi.com/manage-api-key) | 100 free/mo |

---

## 🛠 Available Scripts

```bash
npm run dev       # Start dev server at localhost:5173
npm run build     # Production build → dist/
npm run preview   # Preview production build locally
npm run lint      # Run oxlint
```

---

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'Add my feature'`
4. Push and open a Pull Request

---

## 📄 License

MIT © 2025 — free to use, modify, and distribute.
