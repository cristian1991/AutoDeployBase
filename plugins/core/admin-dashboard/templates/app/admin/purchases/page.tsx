'use client';

import { CreditCard, ExternalLink } from 'lucide-react';

export default function PurchasesPage() {
  return (
    <div className="purchases-page">
      <div className="page-header">
        <h1>Purchases</h1>
        <p>Review completed purchases and entitlement health.</p>
      </div>

      <div className="card">
        <div className="card-icon">
          <CreditCard size={20} />
        </div>
        <div>
          <h2>Billing Portal</h2>
          <p>
            Purchase history and invoice data are managed by your cloud billing backend.
          </p>
          <a href="https://api.codenexus.cloud" target="_blank" rel="noreferrer" className="link-btn">
            <ExternalLink size={16} /> Open Billing Portal
          </a>
        </div>
      </div>

      <style jsx>{`
        .purchases-page { max-width: 980px; margin: 0 auto; }
        .page-header { margin-bottom: 1.5rem; }
        .page-header h1 { font-size: 1.875rem; margin: 0 0 0.5rem 0; color: #1e293b; }
        .page-header p { margin: 0; color: #64748b; }
        .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 0.75rem; padding: 1rem; display: flex; gap: 0.875rem; }
        .card-icon { width: 40px; height: 40px; border-radius: 0.5rem; background: #eff6ff; color: #2563eb; display: flex; align-items: center; justify-content: center; }
        .card h2 { margin: 0 0 0.35rem 0; color: #1e293b; }
        .card p { margin: 0 0 0.75rem 0; color: #64748b; }
        .link-btn { display: inline-flex; gap: 0.4rem; align-items: center; padding: 0.5rem 0.75rem; border: 1px solid #cbd5e1; border-radius: 0.5rem; color: #0f172a; text-decoration: none; }
      `}</style>
    </div>
  );
}
