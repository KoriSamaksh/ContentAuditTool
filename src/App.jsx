import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import SettingsPage  from './pages/SettingsPage';
import SearchPage    from './pages/SearchPage';
import AnalyzePage   from './pages/AnalyzePage';
import KeywordsPage  from './pages/KeywordsPage';
import HashtagsPage  from './pages/HashtagsPage';
import RewritePage   from './pages/RewritePage';
import OutlinePage   from './pages/OutlinePage';
import { AppProvider } from './context/AppContext';

export default function App() {
  return (
    <AppProvider>
      <div className="app-shell">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/"          element={<Navigate to="/settings" replace />} />
            <Route path="/settings"  element={<SettingsPage />} />
            <Route path="/search"    element={<SearchPage />} />
            <Route path="/analyze"   element={<AnalyzePage />} />
            <Route path="/keywords"  element={<KeywordsPage />} />
            <Route path="/hashtags"  element={<HashtagsPage />} />
            <Route path="/rewrite"   element={<RewritePage />} />
            <Route path="/outline"   element={<OutlinePage />} />
          </Routes>
        </main>
      </div>
    </AppProvider>
  );
}
