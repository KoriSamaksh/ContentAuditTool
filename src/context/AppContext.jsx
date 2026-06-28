// Context for sharing state between pages
import { createContext, useContext, useState } from 'react';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [searchResults, setSearchResults] = useState(null); // { topic, items }
  const [keywords, setKeywords] = useState([]);             // [{keyword, reason}]

  return (
    <AppContext.Provider value={{ searchResults, setSearchResults, keywords, setKeywords }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}
