'use client';

import { BookOpen, ExternalLink } from 'lucide-react';

export default function AdminDocsPage() {
  return (
    <div className="docs-page">
      <div className="page-header">
        <h1>Docs</h1>
        <p>Operational guides for imports, plugins, and deployment workflows.</p>
      </div>

      <div className="card">
        <div className="card-icon">
          <BookOpen size={20} />
        </div>
        <div>
          <h2>AutoDeployBase Docs</h2>
          <p>Use the official docs for bridge-plan setup, admin integration, and plugin operations.</p>
          <a href="https://docs.codenexus.cloud" target="_blank" rel="noreferrer" className="link-btn">
            <ExternalLink size={16} /> Open Docs
          </a>
        </div>
      </div>

      <style jsx>{`
        .docs-page { max-width: 980px; margin: 0 auto; }
        .page-header { margin-bottom: 1.5rem; }
        .page-header h1 { font-size: 1.875rem; margin: 0 0 0.5rem 0; color: #1e293b; }
        .page-header p { margin: 0; color: #64748b; }
        .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 0.75rem; padding: 1rem; display: flex; gap: 0.875rem; }
        .card-icon { width: 40px; height: 40px; border-radius: 0.5rem; background: #ecfeff; color: #0891b2; display: flex; align-items: center; justify-content: center; }
        .card h2 { margin: 0 0 0.35rem 0; color: #1e293b; }
        .card p { margin: 0 0 0.75rem 0; color: #64748b; }
        .link-btn { display: inline-flex; gap: 0.4rem; align-items: center; padding: 0.5rem 0.75rem; border: 1px solid #cbd5e1; border-radius: 0.5rem; color: #0f172a; text-decoration: none; }
      `}</style>
    </div>
  );
}
