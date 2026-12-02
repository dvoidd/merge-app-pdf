import React from 'react';
import type { Page } from '../App';
import { FileText, ArrowLeft, ShieldCheck } from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

const NAV_ITEMS: { id: Page; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'merge', label: 'Merge' },
  { id: 'reorder-pdf', label: 'Replace & Reorder' },
  { id: 'image-to-pdf', label: 'Image → PDF' },
  { id: 'pdf-to-image', label: 'PDF → Image' },
  { id: 'camera-to-pdf', label: 'Camera' },
];

const Layout: React.FC<LayoutProps> = ({ children, currentPage, onNavigate }) => {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand-group">
            {currentPage !== 'home' && (
              <button
                className="btn-icon"
                onClick={() => onNavigate('home')}
                aria-label="Back to home"
                title="Back to Home"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <button className="brand-btn" onClick={() => onNavigate('home')}>
              <span className="brand-logo">
                <FileText size={20} color="white" />
              </span>
              <span className="brand-title">Pro PDF Utility</span>
            </button>
          </div>

          <nav className="nav-pills" aria-label="PDF tools navigation">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                className={`nav-pill ${currentPage === item.id ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
                aria-current={currentPage === item.id ? 'page' : undefined}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <span className="privacy-badge">
            <ShieldCheck size={14} />
            100% Local
          </span>
        </div>
      </header>

      <main className="app-container">{children}</main>

      <footer
        style={{
          marginTop: 'auto',
          textAlign: 'center',
          padding: '1.75rem 1rem',
          color: 'var(--text-secondary)',
          fontSize: '0.875rem',
        }}
      >
        <p>&copy; {new Date().getFullYear()} Pro PDF Utility. All processing stays in your browser.</p>
      </footer>
    </>
  );
};

export default Layout;
