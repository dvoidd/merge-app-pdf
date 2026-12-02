import React from 'react';
import type { Page } from '../App';
import { FilePlus, Image as ImageIcon, Images, Camera, ArrowRight, ShieldCheck, Layers, type LucideIcon } from 'lucide-react';

interface HomeProps {
  onNavigate: (page: Page) => void;
}

const TOOLS: {
  id: Page;
  title: string;
  description: string;
  iconBg: string;
  iconColor: string;
  Icon: LucideIcon;
}[] = [
  {
    id: 'merge',
    title: 'Merge PDF',
    description: 'Combine multiple PDF files in your preferred order into a single document.',
    iconBg: 'rgba(99, 102, 241, 0.14)',
    iconColor: '#818cf8',
    Icon: FilePlus,
  },
  {
    id: 'reorder-pdf',
    title: 'Replace & Reorder PDF',
    description: 'Merge PDFs first, then drag & drop to reorder or replace individual page contents.',
    iconBg: 'rgba(245, 158, 11, 0.14)',
    iconColor: '#fbbf24',
    Icon: Layers,
  },
  {
    id: 'image-to-pdf',
    title: 'Image to PDF',
    description: 'Turn JPG or PNG images into a clean PDF with live thumbnail previews.',
    iconBg: 'rgba(16, 185, 129, 0.14)',
    iconColor: '#34d399',
    Icon: ImageIcon,
  },
  {
    id: 'pdf-to-image',
    title: 'PDF to Image',
    description: 'Extract every PDF page as crisp PNG images or download all as a ZIP.',
    iconBg: 'rgba(239, 68, 68, 0.14)',
    iconColor: '#f87171',
    Icon: Images,
  },
  {
    id: 'camera-to-pdf',
    title: 'Camera to PDF',
    description: 'Snap document photos directly from your camera with brightness enhancement.',
    iconBg: 'rgba(236, 72, 153, 0.14)',
    iconColor: '#f472b6',
    Icon: Camera,
  },
];

const Home: React.FC<HomeProps> = ({ onNavigate }) => {
  return (
    <div className="animate-fade-in" style={{ paddingTop: '1.25rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.4rem 0.9rem',
            borderRadius: '999px',
            background: 'rgba(99, 102, 241, 0.12)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            color: '#c7d2fe',
            fontSize: '0.82rem',
            fontWeight: 500,
            marginBottom: '1.25rem',
          }}
        >
          <ShieldCheck size={15} />
          Processed locally in your browser &middot; Zero uploads
        </div>

        <h1
          style={{
            fontSize: 'clamp(2.1rem, 5vw, 3.15rem)',
            marginBottom: '0.9rem',
            background: 'linear-gradient(to right, #ffffff, #94a3b8)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          All-in-One PDF Tools
        </h1>
        <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', maxWidth: '580px', margin: '0 auto' }}>
          Merge, convert, and extract PDF files seamlessly. Fast, offline-friendly, and 100% private.
        </p>
      </div>

      <div className="tool-grid">
        {TOOLS.map(({ id, title, description, iconBg, iconColor, Icon }) => (
          <button
            key={id}
            type="button"
            className="glass-panel tool-card"
            onClick={() => onNavigate(id)}
          >
            <div className="tool-card-icon" style={{ background: iconBg }}>
              <Icon size={38} color={iconColor} />
            </div>
            <h2 style={{ fontSize: '1.35rem', marginBottom: '0.6rem', color: 'var(--text-primary)' }}>
              {title}
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>{description}</p>
            <span className="tool-card-cta">
              Open tool <ArrowRight size={15} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Home;
