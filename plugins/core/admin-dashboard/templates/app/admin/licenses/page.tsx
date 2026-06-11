'use client';

import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';

interface LicenseItem {
  id?: string;
  key?: string;
  plugin?: { name?: string };
}

export default function LicensesPage() {
  const [licenses, setLicenses] = useState<LicenseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch('/api/licenses');
        if (response.ok) {
          const data = await response.json();
          setLicenses(Array.isArray(data) ? data : []);
        }
      } finally {
        setLoading(false);
      }
    })().catch(() => setLoading(false));
  }, []);

  return (
    <div className="licenses-page">
      <div className="page-header">
        <h1>Licenses</h1>
        <p>Activate and track plugin license assignments.</p>
      </div>

      <div className="card">
        {loading ? (
          <p>Loading licenses...</p>
        ) : licenses.length === 0 ? (
          <p>No active licenses found.</p>
        ) : (
          <ul>
            {licenses.map((item, idx) => (
              <li key={item.id || item.key || String(idx)}>
                <KeyRound size={14} />
                <span>{item.plugin?.name || 'Bundle License'}</span>
                <code>{item.key || 'N/A'}</code>
              </li>
            ))}
          </ul>
        )}
      </div>

      <style jsx>{`
        .licenses-page { max-width: 980px; margin: 0 auto; }
        .page-header { margin-bottom: 1.5rem; }
        .page-header h1 { font-size: 1.875rem; margin: 0 0 0.5rem 0; color: #1e293b; }
        .page-header p { margin: 0; color: #64748b; }
        .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 0.75rem; padding: 1rem; }
        ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
        li { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 0.5rem; background: #f8fafc; border-radius: 0.5rem; padding: 0.5rem 0.625rem; }
        code { font-size: 0.75rem; background: #e2e8f0; padding: 0.15rem 0.35rem; border-radius: 0.35rem; }
      `}</style>
    </div>
  );
}
