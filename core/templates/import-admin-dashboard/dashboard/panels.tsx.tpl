import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ADBMarketplacePage } from '../plugins/ADBMarketplacePage';
import { resolveAdbPublicEnv } from '../lib/adb-env';
import { Key, ShoppingBag, Zap, ArrowRight, BookOpen, Terminal, ExternalLink } from 'lucide-react';

const PLUGIN_DIRECTORY_URL = resolveAdbPublicEnv('AUTODEPLOYBASE_PLUGIN_DIRECTORY_URL', '/api/admin/plugins/marketplace');
const LICENSES_LIST_URL = resolveAdbPublicEnv('AUTODEPLOYBASE_LICENSES_LIST_URL', '');
const LICENSES_ACTIVATE_URL = resolveAdbPublicEnv('AUTODEPLOYBASE_LICENSES_ACTIVATE_URL', '');
const API_TOKEN = resolveAdbPublicEnv('AUTODEPLOYBASE_API_TOKEN', '');

function withAuthHeaders(headers = {}) {
  if (!API_TOKEN) {
    return headers;
  }

  return {
    ...headers,
    Authorization: 'Bearer ' + API_TOKEN
  };
}

async function fetchWithRetry(url, options = {}, retries = 2) {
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
}

function normalizeCatalogPlugins(payload) {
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
}

function extractLicenseRows(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.licenses)) {
    return payload.licenses;
  }

  if (Array.isArray(payload?.data)) {
    return payload.data;
  }

  return [];
}

function mapLicenseRecord(item) {
  return {
    id: item.id || item.license_id || item.key,
    key: item.key || item.licenseKey || item.license_key || 'N/A',
    isActive: item.isActive !== false && item.status !== 'inactive',
    plugin: {
      name: item.plugin?.name || item.pluginName || item.plugin_name || 'Bundle License'
    }
  };
}

export function OverviewPanel() {
  const [installed, setInstalled] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [installedRes, catalogRes] = await Promise.all([
          fetchWithRetry('/api/admin/plugins/installed', { headers: withAuthHeaders() }).catch(() => null),
          fetchWithRetry(PLUGIN_DIRECTORY_URL, { headers: withAuthHeaders() }).catch(() => null)
        ]);
        if (installedRes?.ok) {
          const payload = await installedRes.json();
          setInstalled(Array.isArray(payload.plugins) ? payload.plugins : []);
        }
        if (catalogRes?.ok) {
          const payload = await catalogRes.json();
          setCatalog(normalizeCatalogPlugins(payload));
        }
      } finally {
        setLoading(false);
      }
    })().catch(() => setLoading(false));
  }, []);

  const stats = useMemo(() => ([
    { name: 'Active Licenses', value: installed.length, icon: Key, color: 'text-blue-500', bgColor: 'bg-blue-500/10' },
    { name: 'Total Purchases', value: installed.filter((p) => p.tier === 'premium').length, icon: ShoppingBag, color: 'text-green-500', bgColor: 'bg-green-500/10' },
    { name: 'Available Plugins', value: catalog.length, icon: Zap, color: 'text-purple-500', bgColor: 'bg-purple-500/10' }
  ]), [installed, catalog]);

  const actions = [
    {
      title: 'Install a Plugin',
      description: 'Browse and install plugins directly from marketplace.',
      icon: ShoppingBag,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10',
      href: '/_adb/admin/marketplace',
      linkText: 'Open marketplace'
    },
    {
      title: 'CLI Documentation',
      description: 'Learn import, bridge-plan, and plugin operations.',
      icon: BookOpen,
      color: 'text-green-500',
      bgColor: 'bg-green-500/10',
      href: 'https://docs.codenexus.cloud',
      external: true,
      linkText: 'Read docs'
    },
    {
      title: 'Suggested Command',
      description: 'Validate runtime normalization before deployment.',
      icon: Terminal,
      color: 'text-cyan-500',
      bgColor: 'bg-cyan-500/10',
      code: 'autodeploybase import . --from react --clean-finalize'
    }
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.name}>
            <div className="relative overflow-hidden rounded-xl bg-card border border-border p-6 hover:border-primary/30 transition-colors">
              <div className={`absolute -right-4 -top-4 h-24 w-24 rounded-full ${stat.bgColor} opacity-50 blur-2xl`} />
              <div className="relative flex items-center">
                <div className={`p-3 rounded-lg ${stat.bgColor}`}>
                  <stat.icon className={`h-6 w-6 ${stat.color}`} />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-muted-foreground">{stat.name}</p>
                  <p className="text-2xl font-bold text-card-foreground">{loading ? '...' : stat.value}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-card border border-border overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h3 className="font-semibold text-card-foreground">Installed Plugins</h3>
            <p className="text-sm text-muted-foreground">Recently installed plugin inventory</p>
          </div>
          <Link to="/_adb/admin/licenses">
            <Button variant="ghost" size="sm" className="gap-1">View all <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
        <div className="divide-y divide-border">
          {installed.length > 0 ? installed.slice(0, 5).map((plugin, idx) => (
            <div key={plugin.slug || idx} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Key className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-card-foreground">{plugin.name || plugin.slug}</p>
                  <p className="text-sm text-muted-foreground font-mono">{plugin.slug}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="default">{plugin.isEnabled === false ? 'Disabled' : 'Active'}</Badge>
                <span className="text-sm text-muted-foreground">{plugin.tier || 'public'}</span>
              </div>
            </div>
          )) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4"><Key className="h-8 w-8 text-muted-foreground" /></div>
              <h3 className="text-sm font-medium text-foreground">No plugins installed yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">Install plugins from marketplace to get started.</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {actions.map((action) => (
          <div key={action.title} className="rounded-xl bg-card border border-border p-6 hover:border-primary/30 hover:shadow-md transition-all duration-300">
            {action.href ? (
              <a href={action.href} target={action.external ? '_blank' : undefined} rel={action.external ? 'noreferrer' : undefined} className="block">
                <div className="flex items-start gap-4">
                  <div className={`p-3 rounded-lg ${action.bgColor}`}><action.icon className={`h-6 w-6 ${action.color}`} /></div>
                  <div>
                    <h3 className="font-semibold text-card-foreground">{action.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{action.description}</p>
                    <p className="mt-3 text-sm text-primary font-medium">{action.linkText} {action.external ? <ExternalLink className="inline h-3 w-3" /> : '->'}</p>
                  </div>
                </div>
              </a>
            ) : (
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-lg ${action.bgColor}`}><action.icon className={`h-6 w-6 ${action.color}`} /></div>
                <div>
                  <h3 className="font-semibold text-card-foreground">{action.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{action.description}</p>
                  <div className="mt-3"><code className="text-xs bg-muted px-3 py-1.5 rounded-lg font-mono text-foreground">{action.code}</code></div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function MarketplacePanel() {
  return <ADBMarketplacePage />;
}

export function PurchasesPanel() {
  return (
    <div className="space-y-8">
      <div className="rounded-xl bg-card border border-border p-6">
        <h3 className="font-semibold text-card-foreground">Purchases</h3>
        <p className="text-sm text-muted-foreground mt-1">Order history is available via your billing backend.</p>
        <div className="mt-4">
          <a href="https://api.codenexus.cloud" target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">Open Billing Portal</Button>
          </a>
        </div>
      </div>
    </div>
  );
}

export function LicensesPanel() {
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [licenseKey, setLicenseKey] = useState('');
  const [message, setMessage] = useState('');

  const fetchLicenses = async () => {
    if (!LICENSES_LIST_URL) {
      setLicenses([]);
      return;
    }

    const response = await fetchWithRetry(LICENSES_LIST_URL, {
      headers: withAuthHeaders()
    }).catch(() => null);
    if (response?.ok) {
      const payload = await response.json();
      setLicenses(extractLicenseRows(payload).map(mapLicenseRecord));
      return;
    }

    setLicenses([]);
  };

  useEffect(() => {
    (async () => {
      try {
        await fetchLicenses();
      } finally {
        setLoading(false);
      }
    })().catch(() => setLoading(false));
  }, []);

  const activateLicense = async () => {
    const key = licenseKey.trim();
    if (!key) return;
    if (!LICENSES_ACTIVATE_URL) {
      setMessage('Activation URL is not configured.');
      return;
    }

    const response = await fetchWithRetry(LICENSES_ACTIVATE_URL, {
      method: 'POST',
      headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ licenseKey: key, machineId: 'dashboard-browser', projectName: 'ADB Dashboard' })
    }).catch(() => null);
    if (!response?.ok) {
      setMessage('Could not activate license.');
      return;
    }
    setMessage('License activated successfully.');
    setLicenseKey('');
    await fetchLicenses();
  };

  return (
    <div className="space-y-8">
      <div className="rounded-xl bg-card border border-border p-6">
        <h3 className="font-semibold text-card-foreground">Add / Activate License</h3>
        <p className="text-sm text-muted-foreground mt-1">Paste a license key to activate it for this account.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Input value={licenseKey} onChange={(e) => setLicenseKey(e.target.value)} placeholder="ADB-XXXXX-XXXXX-XXXXX-XXXXX" className="font-mono" />
          <Button onClick={activateLicense}>Activate</Button>
        </div>
        {message ? <p className="mt-2 text-sm text-muted-foreground">{message}</p> : null}
      </div>

      <div className="rounded-xl bg-card border border-border overflow-hidden">
        <div className="p-6 border-b border-border"><h3 className="font-semibold text-card-foreground">License Inventory</h3></div>
        <div className="divide-y divide-border">
          {loading ? <div className="p-6 text-sm text-muted-foreground">Loading licenses...</div> : null}
          {!loading && licenses.length === 0 ? <div className="p-6 text-sm text-muted-foreground">No licenses yet.</div> : null}
          {licenses.map((license, idx) => (
            <div key={license.id || idx} className="p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-card-foreground">{license.plugin?.name || 'Bundle License'}</p>
                <p className="text-sm text-muted-foreground font-mono">{license.key}</p>
              </div>
              <Badge variant={license.isActive ? 'default' : 'outline'}>{license.isActive ? 'Active' : 'Inactive'}</Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsPanel() {
  return (
    <div className="space-y-8">
      <div className="rounded-xl bg-card border border-border p-6">
        <h3 className="font-semibold text-card-foreground">ADB Runtime Settings</h3>
        <p className="text-sm text-muted-foreground mt-1">Recommended environment configuration.</p>
        <pre className="mt-4 text-xs bg-muted px-3 py-2 rounded font-mono text-foreground whitespace-pre-wrap">AUTODEPLOYBASE_API_URL=https://api.codenexus.cloud/v1
AUTODEPLOYBASE_MARKETPLACE_URL=https://api.codenexus.cloud
VITE_AUTODEPLOYBASE_PLUGIN_DIRECTORY_URL=https://api.codenexus.cloud/plugins
VITE_AUTODEPLOYBASE_LICENSES_LIST_URL=
VITE_AUTODEPLOYBASE_LICENSES_ACTIVATE_URL=https://api.codenexus.cloud/api/public/licenses/activate
VITE_AUTODEPLOYBASE_API_TOKEN=
AUTODEPLOYBASE_API_TOKEN=</pre>
      </div>
    </div>
  );
}

export function DocsPanel() {
  return (
    <div className="space-y-8">
      <div className="rounded-xl bg-card border border-border p-6">
        <h3 className="font-semibold text-card-foreground">Documentation</h3>
        <p className="text-sm text-muted-foreground mt-1">Bridge plan, import, plugin operations, and deployment guides.</p>
        <div className="mt-4">
          <a href="https://docs.codenexus.cloud" target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">Open Docs</Button>
          </a>
        </div>
      </div>
    </div>
  );
}
