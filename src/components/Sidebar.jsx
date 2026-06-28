import { NavLink } from 'react-router-dom';
import {
  Settings,
  Search,
  FileText,
  Tag,
  LayoutList,
  Hash,
  GitCompare,
} from 'lucide-react';

const navItems = [
  { to: '/settings', icon: Settings,   label: 'Settings'  },
  { to: '/search',   icon: Search,     label: 'Search'    },
  { to: '/analyze',  icon: FileText,   label: 'Analyze'   },
  { to: '/keywords', icon: Tag,        label: 'Keywords'  },
  { to: '/hashtags', icon: Hash,       label: 'Hashtags'  },
  { to: '/rewrite',  icon: GitCompare, label: 'Rewrite'   },
  { to: '/outline',  icon: LayoutList, label: 'Outline'   },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-title">Content Audit</div>
        <div className="brand-sub">B2B Research Assistant</div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section-label">Tools</div>
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <Icon className="nav-icon" size={15} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <p>v1.1.0 — Local Tool</p>
      </div>
    </aside>
  );
}
