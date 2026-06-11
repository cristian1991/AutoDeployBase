'use client';

import { useEffect, useState } from 'react';
import { Package, Settings, CheckCircle, XCircle, RefreshCw, Store, Download, CreditCard, BookOpen, ExternalLink } from 'lucide-react';

interface InstalledPlugin {
  slug: string;
  name: string;
  version: string;
  isEnabled: boolean;
  installedAt: string;
  hasSettings: boolean;
}

interface MarketplacePlugin {
  slug: string;
  name: string;
  description: string;
  tier: string;
  price: number | null;
  installed: boolean;
}

interface InstallJobProgress {
  jobId: string;
  status: 'queued' | 'syncing' | 'installing' | 'finalizing' | 'success' | 'failed';
  progress: number;
  logs?: string[];
  error?: string;
}

export default function PluginsPage() {
  const showDebugLogs = process.env.NODE_ENV !== 'production';
  const [activePanel, setActivePanel] = useState<'plugins' | 'marketplace' | 'purchases' | 'settings' | 'docs'>('plugins');

  const [plugins, setPlugins] = useState<InstalledPlugin[]>([]);
  const [marketplacePlugins, setMarketplacePlugins] = useState<MarketplacePlugin[]>([]);
  const [marketplaceWarning, setMarketplaceWarning] = useState<string | null>(null);
  const [installingSlug, setInstallingSlug] = useState<string | null>(null);
  const [installProgress, setInstallProgress] = useState<Record<string, InstallJobProgress>>({});
  const [loading, setLoading] = useState(true);

  const getInstallStatusLine = (job: InstallJobProgress) => {
    switch (job.status) {
      case 'queued':
        return 'Queued for installation...';
      case 'syncing':
        return 'Syncing marketplace catalog and entitlements...';
      case 'installing':
        return 'Installing plugin files into your project...';
      case 'finalizing':
        return 'Finalizing plugin registration...';
      case 'success':
        return 'Installed successfully.';
      case 'failed':
        return 'Installation failed. Review details.';
      default:
        return 'Preparing installation...';
    }
  };

  useEffect(() => {
    fetchPlugins();
    fetchMarketplace();
  }, []);

  const fetchPlugins = async () => {
    try {
      const response = await fetch('/api/admin/plugins');
      if (response.ok) {
        const data = await response.json();
        setPlugins(data.plugins || []);
      } else {
        // Demo data for development
        setPlugins([
          { slug: 'admin-dashboard', name: 'Admin Dashboard', version: '1.0.0', isEnabled: true, installedAt: '2024-01-15', hasSettings: true },
          { slug: 'theme-editor', name: 'Theme Editor', version: '1.0.0', isEnabled: true, installedAt: '2024-01-16', hasSettings: true },
          { slug: 'cms-editor', name: 'CMS Editor', version: '1.0.0', isEnabled: true, installedAt: '2024-01-17', hasSettings: true }
        ]);
      }
    } catch (error) {
      console.error('Failed to fetch plugins:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMarketplace = async () => {
    try {
      const response = await fetch('/api/admin/plugins/marketplace');
      const data = await response.json();
      if (response.ok) {
        setMarketplacePlugins(data.plugins || []);
        setMarketplaceWarning(data.warning || null);
      }
    } catch (error) {
      console.error('Failed to fetch marketplace plugins:', error);
      setMarketplaceWarning('Marketplace unavailable right now.');
    }
  };

  const installPlugin = async (slug: string) => {
    setInstallingSlug(slug);
    try {
      const response = await fetch('/api/admin/plugins/marketplace/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || data.message || 'Install failed');
      }

      const payload = await response.json();
      const jobId = payload?.jobId;
      if (!jobId) {
        throw new Error('Install job was not created');
      }

      let finished = false;
      while (!finished) {
        const jobResponse = await fetch(`/api/admin/plugins/marketplace/install?jobId=${encodeURIComponent(jobId)}`, {
          cache: 'no-store'
        });

        if (!jobResponse.ok) {
          throw new Error('Failed to read install progress');
        }

        const jobPayload = await jobResponse.json();
        const job = jobPayload?.job;
        if (job) {
          setInstallProgress((prev) => ({
            ...prev,
            [slug]: {
              jobId: job.jobId,
              status: job.status,
              progress: job.progress,
              logs: Array.isArray(job.logs) ? job.logs : [],
              error: job.error
            }
          }));

          if (job.status === 'success' || job.status === 'failed') {
            finished = true;
            if (job.status === 'failed') {
              throw new Error(job.error || 'Install failed');
            }
          }
        }

        if (!finished) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }

      await fetchPlugins();
      await fetchMarketplace();
    } catch (error) {
      console.error('Failed to install plugin:', error);
      alert(error instanceof Error ? error.message : 'Failed to install plugin');
    } finally {
      setInstallingSlug(null);
    }
  };

  const togglePlugin = async (slug: string, enabled: boolean) => {
    try {
      const response = await fetch(`/api/admin/plugins/${slug}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isEnabled: enabled })
      });

      if (response.ok) {
        setPlugins(plugins.map(p => 
          p.slug === slug ? { ...p, isEnabled: enabled } : p
        ));
      }
    } catch (error) {
      console.error('Failed to toggle plugin:', error);
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
      </div>
    );
  }

  return (
    <div className="plugins-page">
      <div className="page-header">
        <div>
          <h1>ADB Admin</h1>
          <p>Core dashboard for plugins, purchases, settings, and docs.</p>
        </div>
        <button className="btn-secondary" onClick={fetchPlugins}>
          <RefreshCw size={18} />
          Refresh
        </button>
      </div>

      <div className="panel-nav" role="tablist" aria-label="ADB admin sections">
        <button className={`panel-tab ${activePanel === 'plugins' ? 'active' : ''}`} onClick={() => setActivePanel('plugins')}>Plugins</button>
        <button className={`panel-tab ${activePanel === 'marketplace' ? 'active' : ''}`} onClick={() => setActivePanel('marketplace')}>Marketplace</button>
        <button className={`panel-tab ${activePanel === 'purchases' ? 'active' : ''}`} onClick={() => setActivePanel('purchases')}>Purchases</button>
        <button className={`panel-tab ${activePanel === 'settings' ? 'active' : ''}`} onClick={() => setActivePanel('settings')}>Settings</button>
        <button className={`panel-tab ${activePanel === 'docs' ? 'active' : ''}`} onClick={() => setActivePanel('docs')}>Docs</button>
      </div>

      {activePanel === 'plugins' && (
      <div className="plugins-grid">
        {plugins.map(plugin => (
          <div key={plugin.slug} className={`plugin-card ${!plugin.isEnabled ? 'disabled' : ''}`}>
            <div className="plugin-header">
              <div className="plugin-icon">
                <Package size={24} />
              </div>
              <div className="plugin-status">
                {plugin.isEnabled ? (
                  <span className="status enabled">
                    <CheckCircle size={14} /> Enabled
                  </span>
                ) : (
                  <span className="status disabled">
                    <XCircle size={14} /> Disabled
                  </span>
                )}
              </div>
            </div>

            <div className="plugin-content">
              <h3>{plugin.name}</h3>
              <p className="plugin-version">v{plugin.version}</p>
              <p className="plugin-installed">Installed {new Date(plugin.installedAt).toLocaleDateString()}</p>
            </div>

            <div className="plugin-actions">
              {plugin.hasSettings && (
                <a href={`/admin/plugins/${plugin.slug}/settings`} className="btn-icon">
                  <Settings size={18} />
                </a>
              )}
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={plugin.isEnabled}
                  onChange={(e) => togglePlugin(plugin.slug, e.target.checked)}
                />
                <span className="toggle-slider" />
              </label>
            </div>
          </div>
        ))}
      </div>
      )}

      {activePanel === 'marketplace' && (
      <div className="marketplace-section">
        <div className="marketplace-header">
          <div>
            <h2>
              <Store size={18} /> Marketplace
            </h2>
            <p>Install plugins directly from the AutoDeployBase marketplace.</p>
          </div>
          <button className="btn-secondary" onClick={fetchMarketplace}>
            <RefreshCw size={18} /> Refresh Catalog
          </button>
        </div>

        {marketplaceWarning && (
          <div className="marketplace-warning">{marketplaceWarning}</div>
        )}

        <div className="marketplace-grid">
          {marketplacePlugins.map((plugin) => (
            <div key={plugin.slug} className="marketplace-card">
              <div className="marketplace-title-row">
                <h3>{plugin.name}</h3>
                <span className="tier-pill">{plugin.tier}</span>
              </div>
              <p>{plugin.description || 'No description available.'}</p>
              <div className="marketplace-actions">
                <span className="price-label">
                  {plugin.price ? `$${plugin.price}` : 'Free'}
                </span>
                <button
                  className="btn-secondary"
                  disabled={plugin.installed || installingSlug === plugin.slug}
                  onClick={() => installPlugin(plugin.slug)}
                >
                  <Download size={16} />
                  {plugin.installed ? 'Installed' : installingSlug === plugin.slug ? 'Installing...' : 'Install'}
                </button>
              </div>
              {installProgress[plugin.slug] && (
                <div className="install-progress-wrap">
                  <p className={`install-status-line ${installProgress[plugin.slug].status === 'failed' ? 'failed' : ''}`}>
                    {getInstallStatusLine(installProgress[plugin.slug])}
                  </p>
                  <div className="install-progress-meta">
                    <span>{installProgress[plugin.slug].status}</span>
                    <span>{installProgress[plugin.slug].progress}%</span>
                  </div>
                  <div className="install-progress-track">
                    <div
                      className={`install-progress-fill ${installProgress[plugin.slug].status === 'failed' ? 'failed' : ''}`}
                      style={{ width: `${installProgress[plugin.slug].progress}%` }}
                    />
                  </div>
                  {installProgress[plugin.slug].error && (
                    <p className="install-progress-error">{installProgress[plugin.slug].error}</p>
                  )}
                  {showDebugLogs && installProgress[plugin.slug].logs && installProgress[plugin.slug].logs!.length > 0 && (
                    <details className="install-progress-logs">
                      <summary>View debug logs</summary>
                      <pre>{installProgress[plugin.slug].logs!.join('\n')}</pre>
                    </details>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      )}

      {activePanel === 'purchases' && (
        <div className="marketplace-section">
          <div className="marketplace-header">
            <div>
              <h2><CreditCard size={18} /> Purchases</h2>
              <p>Review plugin purchases and entitlement status.</p>
            </div>
          </div>
          <div className="marketplace-card">
            <p>Purchase management is available via your ADB account and license entitlements.</p>
            <a className="btn-secondary" href="https://api.codenexus.cloud" target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> Open Billing Portal
            </a>
          </div>
        </div>
      )}

      {activePanel === 'settings' && (
        <div className="marketplace-section">
          <div className="marketplace-header">
            <div>
              <h2><Settings size={18} /> Settings</h2>
              <p>Configure core ADB runtime behavior for this project.</p>
            </div>
          </div>
          <div className="marketplace-card">
            <p>Recommended environment settings:</p>
            <pre className="install-progress-logs-code">AUTODEPLOYBASE_API_URL=https://api.codenexus.cloud/v1</pre>
          </div>
        </div>
      )}

      {activePanel === 'docs' && (
        <div className="marketplace-section">
          <div className="marketplace-header">
            <div>
              <h2><BookOpen size={18} /> Docs</h2>
              <p>Operational guidance and integration references.</p>
            </div>
          </div>
          <div className="marketplace-card">
            <p>Use docs to manage plugin install, bridge plans, and import cutover workflows.</p>
            <a className="btn-secondary" href="https://docs.codenexus.cloud" target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> Open Docs
            </a>
          </div>
        </div>
      )}

      {plugins.length === 0 && (
        <div className="empty-state">
          <Package size={48} className="empty-icon" />
          <h3>No Plugins Installed</h3>
          <p>Plugins will appear here when installed in your project.</p>
        </div>
      )}

      <style jsx>{`
        .plugins-page {
          max-width: 1200px;
          margin: 0 auto;
        }

        .page-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 2rem;
        }

        .page-header h1 {
          font-size: 1.875rem;
          font-weight: 700;
          color: #1e293b;
          margin: 0 0 0.5rem 0;
        }

        .page-header p {
          color: #64748b;
          margin: 0;
        }

        .btn-secondary {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.25rem;
          background: var(--admin-card-bg, white);
          color: #334155;
          border: 1px solid var(--admin-border, #e2e8f0);
          border-radius: 0.5rem;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .btn-secondary:hover {
          background: #f8fafc;
        }

        .plugins-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 1.5rem;
        }

        .panel-nav {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 1.5rem;
        }

        .panel-tab {
          border: 1px solid #cbd5e1;
          background: #fff;
          color: #334155;
          border-radius: 999px;
          font-size: 0.85rem;
          padding: 0.35rem 0.8rem;
          cursor: pointer;
        }

        .panel-tab.active {
          border-color: #0f172a;
          background: #0f172a;
          color: #fff;
        }

        .plugin-card {
          background: var(--admin-card-bg, white);
          border-radius: 0.75rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          padding: 1.5rem;
          transition: opacity 0.2s ease;
        }

        .plugin-card.disabled {
          opacity: 0.6;
        }

        .plugin-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1rem;
        }

        .plugin-icon {
          width: 48px;
          height: 48px;
          background: #eff6ff;
          color: #3b82f6;
          border-radius: 0.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .plugin-status {
          font-size: 0.75rem;
        }

        .status {
          display: flex;
          align-items: center;
          gap: 0.25rem;
          padding: 0.25rem 0.5rem;
          border-radius: 9999px;
        }

        .status.enabled {
          background: #dcfce7;
          color: #16a34a;
        }

        .status.disabled {
          background: #fee2e2;
          color: #dc2626;
        }

        .plugin-content h3 {
          font-size: 1.125rem;
          font-weight: 600;
          color: #1e293b;
          margin: 0 0 0.25rem 0;
        }

        .plugin-version {
          font-size: 0.875rem;
          color: #64748b;
          margin: 0 0 0.5rem 0;
        }

        .plugin-installed {
          font-size: 0.75rem;
          color: #94a3b8;
          margin: 0;
        }

        .plugin-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 1rem;
          margin-top: 1.5rem;
          padding-top: 1rem;
          border-top: 1px solid var(--admin-border, #e2e8f0);
        }

        .btn-icon {
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f8fafc;
          border-radius: 0.375rem;
          color: #64748b;
          text-decoration: none;
          transition: all 0.15s ease;
        }

        .btn-icon:hover {
          background: #e2e8f0;
          color: #334155;
        }

        .toggle-switch {
          position: relative;
          display: inline-block;
          width: 44px;
          height: 24px;
        }

        .toggle-switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }

        .toggle-slider {
          position: absolute;
          cursor: pointer;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: #cbd5e1;
          transition: 0.2s;
          border-radius: 24px;
        }

        .toggle-slider:before {
          position: absolute;
          content: "";
          height: 18px;
          width: 18px;
          left: 3px;
          bottom: 3px;
          background-color: white;
          transition: 0.2s;
          border-radius: 50%;
        }

        input:checked + .toggle-slider {
          background-color: #3b82f6;
        }

        input:checked + .toggle-slider:before {
          transform: translateX(20px);
        }

        .empty-state {
          text-align: center;
          padding: 4rem 2rem;
          color: #64748b;
        }

        .empty-icon {
          margin-bottom: 1rem;
          opacity: 0.5;
        }

        .empty-state h3 {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1e293b;
          margin: 0 0 0.5rem 0;
        }

        .empty-state p {
          margin: 0;
        }

        .loading-container {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 400px;
        }

        .loading-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid #e2e8f0;
          border-top-color: #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .marketplace-section {
          margin-top: 2rem;
          border-top: 1px solid var(--admin-border, #e2e8f0);
          padding-top: 2rem;
        }

        .marketplace-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 1rem;
        }

        .marketplace-header h2 {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.25rem;
          margin: 0 0 0.25rem 0;
        }

        .marketplace-header p {
          margin: 0;
          color: #64748b;
        }

        .marketplace-warning {
          margin-bottom: 1rem;
          background: #fff7ed;
          border: 1px solid #fdba74;
          color: #9a3412;
          border-radius: 0.5rem;
          padding: 0.75rem 1rem;
        }

        .marketplace-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1rem;
        }

        .marketplace-card {
          background: var(--admin-card-bg, white);
          border: 1px solid var(--admin-border, #e2e8f0);
          border-radius: 0.75rem;
          padding: 1rem;
        }

        .marketplace-title-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.5rem;
        }

        .marketplace-title-row h3 {
          margin: 0;
          font-size: 1rem;
          color: #1e293b;
        }

        .tier-pill {
          background: #e2e8f0;
          color: #334155;
          border-radius: 999px;
          padding: 0.125rem 0.5rem;
          font-size: 0.75rem;
          text-transform: uppercase;
        }

        .marketplace-card p {
          margin: 0;
          color: #64748b;
          font-size: 0.875rem;
          min-height: 2.5rem;
        }

        .marketplace-actions {
          margin-top: 0.75rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .price-label {
          font-size: 0.875rem;
          color: #1e293b;
          font-weight: 600;
        }

        .install-progress-wrap {
          margin-top: 0.75rem;
        }

        .install-status-line {
          margin: 0 0 0.25rem 0;
          font-size: 0.8rem;
          color: #1e293b;
          font-weight: 500;
        }

        .install-status-line.failed {
          color: #b91c1c;
        }

        .install-progress-meta {
          display: flex;
          justify-content: space-between;
          font-size: 0.75rem;
          color: #64748b;
          margin-bottom: 0.25rem;
          text-transform: capitalize;
        }

        .install-progress-track {
          width: 100%;
          height: 8px;
          background: #e2e8f0;
          border-radius: 999px;
          overflow: hidden;
        }

        .install-progress-fill {
          height: 100%;
          background: #3b82f6;
          transition: width 0.3s ease;
        }

        .install-progress-fill.failed {
          background: #dc2626;
        }

        .install-progress-error {
          margin-top: 0.25rem;
          font-size: 0.75rem;
          color: #b91c1c;
        }

        .install-progress-logs {
          margin-top: 0.5rem;
        }

        .install-progress-logs summary {
          cursor: pointer;
          font-size: 0.75rem;
          color: #334155;
        }

        .install-progress-logs pre {
          margin-top: 0.25rem;
          max-height: 120px;
          overflow: auto;
          font-size: 0.7rem;
          background: #0f172a;
          color: #e2e8f0;
          border-radius: 0.375rem;
          padding: 0.5rem;
          white-space: pre-wrap;
        }

        .install-progress-logs-code {
          margin-top: 0.5rem;
          background: #0f172a;
          color: #e2e8f0;
          border-radius: 0.375rem;
          padding: 0.5rem;
          font-size: 0.75rem;
          overflow-x: auto;
        }
      `}</style>
    </div>
  );
}
