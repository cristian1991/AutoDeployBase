import { useEffect, useState } from 'react';
import { resolveAdbPublicEnv } from '../lib/adb-env';

export function ADBMarketplacePage() {
  const showDebugLogs = resolveAdbPublicEnv('DEV', '') === 'true';
  const pluginDirectoryUrl = resolveAdbPublicEnv('AUTODEPLOYBASE_PLUGIN_DIRECTORY_URL', '/api/admin/plugins/marketplace');
  const apiToken = resolveAdbPublicEnv('AUTODEPLOYBASE_API_TOKEN', '');
  const [activePanel, setActivePanel] = useState('marketplace');
  const [plugins, setPlugins] = useState([]);
  const [warning, setWarning] = useState(null);
  const [installing, setInstalling] = useState(null);
  const [progressBySlug, setProgressBySlug] = useState({});

  const getInstallStatusLine = (job) => {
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

  const withAuthHeaders = (headers = {}) => {
    if (!apiToken) {
      return headers;
    }

    return {
      ...headers,
      Authorization: 'Bearer ' + apiToken
    };
  };

  const fetchWithRetry = async (url, options = {}, retries = 2) => {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await fetch(url, options);
      } catch (error) {
        lastError = error;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  };

  const normalizeMarketplacePlugins = (payload) => {
    const rows = Array.isArray(payload?.plugins)
      ? payload.plugins
      : Array.isArray(payload?.items)
        ? payload.items
        : [];

    return rows.map((item) => ({
      slug: item.slug || item.id || item.plugin_slug || 'unknown-plugin',
      name: item.name || item.title || item.slug || 'Unknown Plugin',
      description: item.description || item.summary || '',
      tier: item.tier || item.plan || 'public',
      price: item.price ?? null,
      installed: Boolean(item.installed)
    }));
  };

  const loadMarketplace = async () => {
    const response = await fetchWithRetry(pluginDirectoryUrl, {
      headers: withAuthHeaders()
    });
    const data = await response.json();
    setPlugins(normalizeMarketplacePlugins(data));
    setWarning(data.warning || null);
  };

  useEffect(() => {
    loadMarketplace().catch(() => setWarning('Marketplace unavailable'));
  }, []);

  const installPlugin = async (slug) => {
    setInstalling(slug);
    try {
      const response = await fetch('/api/admin/plugins/installed/install', {
        method: 'POST',
        headers: withAuthHeaders({ 'content-type': 'application/json' }),
        body: JSON.stringify({ slug })
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || data.message || 'Install failed');
      }

      const payload = await response.json();
      const jobId = payload.jobId;
      if (!jobId) {
        throw new Error('Install job was not created');
      }

      let done = false;
      while (!done) {
        const jobResponse = await fetch('/api/admin/plugins/installed?jobId=' + encodeURIComponent(jobId), {
          headers: withAuthHeaders()
        });
        if (!jobResponse.ok) {
          throw new Error('Failed to read install progress');
        }

        const jobPayload = await jobResponse.json();
        const job = jobPayload.job;
        if (job) {
          setProgressBySlug((prev) => ({ ...prev, [slug]: job }));

          if (job.status === 'success' || job.status === 'failed') {
            done = true;
            if (job.status === 'failed') {
              throw new Error(job.error || 'Install failed');
            }
          }
        }

        if (!done) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }

      await loadMarketplace();
    } catch (error) {
      alert(error.message);
    } finally {
      setInstalling(null);
    }
  };

  return (
    <div style={{ padding: 16 }}>
      <h2>ADB Admin</h2>
      <p style={{ marginTop: 0, color: '#64748b' }}>Core dashboard for plugins, purchases, settings, and docs.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <button onClick={() => setActivePanel('marketplace')}>Marketplace</button>
        <button onClick={() => setActivePanel('plugins')}>Installed</button>
        <button onClick={() => setActivePanel('purchases')}>Purchases</button>
        <button onClick={() => setActivePanel('settings')}>Settings</button>
        <button onClick={() => setActivePanel('docs')}>Docs</button>
      </div>
      {warning ? <p style={{ color: '#b45309' }}>{warning}</p> : null}

      {activePanel === 'marketplace' ? (
      <div style={{ display: 'grid', gap: 12 }}>
        {plugins.map((plugin) => {
          const progress = progressBySlug[plugin.slug];
          return (
            <div key={plugin.slug} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
              <strong>{plugin.name}</strong>
              <p style={{ margin: '6px 0' }}>{plugin.description || 'No description'}</p>
              <button disabled={plugin.installed || installing === plugin.slug} onClick={() => installPlugin(plugin.slug)}>
                {plugin.installed ? 'Installed' : installing === plugin.slug ? 'Installing...' : 'Install'}
              </button>

              {progress ? (
                <div style={{ marginTop: 8 }}>
                  <p style={{ margin: '0 0 4px 0', fontSize: 13, color: progress.status === 'failed' ? '#b91c1c' : '#1e293b', fontWeight: 500 }}>
                    {getInstallStatusLine(progress)}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b' }}>
                    <span>{progress.status}</span>
                    <span>{progress.progress}%</span>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: progress.progress + '%',
                        background: progress.status === 'failed' ? '#dc2626' : '#3b82f6',
                        transition: 'width 0.3s ease'
                      }}
                    />
                  </div>
                  {progress.error ? <p style={{ fontSize: 12, color: '#b91c1c' }}>{progress.error}</p> : null}
                  {showDebugLogs && Array.isArray(progress.logs) && progress.logs.length > 0 ? (
                    <details style={{ marginTop: 6 }}>
                      <summary style={{ cursor: 'pointer', fontSize: 12, color: '#334155' }}>View debug logs</summary>
                      <pre
                        style={{
                          marginTop: 4,
                          maxHeight: 120,
                          overflow: 'auto',
                          fontSize: 11,
                          background: '#0f172a',
                          color: '#e2e8f0',
                          borderRadius: 6,
                          padding: 8,
                          whiteSpace: 'pre-wrap'
                        }}
                      >
                        {progress.logs.join('\n')}
                      </pre>
                    </details>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      ) : null}

      {activePanel === 'plugins' ? (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
          <strong>Installed Plugins</strong>
          <p style={{ margin: '6px 0', color: '#64748b' }}>Use the Marketplace tab to install and refresh plugin inventory.</p>
        </div>
      ) : null}

      {activePanel === 'purchases' ? (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
          <strong>Purchases</strong>
          <p style={{ margin: '6px 0', color: '#64748b' }}>Review entitlements and plugin purchases in your ADB account.</p>
          <a href="https://api.codenexus.cloud" target="_blank" rel="noreferrer">Open Billing Portal</a>
        </div>
      ) : null}

      {activePanel === 'settings' ? (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
          <strong>ADB Settings</strong>
          <pre style={{ marginTop: 8, background: '#0f172a', color: '#e2e8f0', borderRadius: 6, padding: 8, whiteSpace: 'pre-wrap' }}>AUTODEPLOYBASE_API_URL=https://api.codenexus.cloud/v1
AUTODEPLOYBASE_MARKETPLACE_URL=https://api.codenexus.cloud</pre>
        </div>
      ) : null}

      {activePanel === 'docs' ? (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
          <strong>Documentation</strong>
          <p style={{ margin: '6px 0', color: '#64748b' }}>Import flow, bridge plan, and plugin operations docs.</p>
          <a href="https://docs.codenexus.cloud" target="_blank" rel="noreferrer">Open Docs</a>
        </div>
      ) : null}
    </div>
  );
}
