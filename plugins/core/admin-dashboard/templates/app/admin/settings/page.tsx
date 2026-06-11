'use client';

import { useEffect, useState } from 'react';
import { Save, RefreshCw } from 'lucide-react';

interface SettingsSchema {
  key: string;
  type: string;
  label: string;
  description?: string;
  required?: boolean;
  default?: any;
  options?: { value: string; label: string }[];
  placeholder?: string;
}

interface SettingsGroup {
  pluginName: string;
  title: string;
  description: string;
  schema: SettingsSchema[];
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [settingsGroups, setSettingsGroups] = useState<SettingsGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await fetch('/api/admin/settings');
      if (response.ok) {
        const data = await response.json();
        setSettings(data.settings || {});
        setSettingsGroups(data.groups || []);
      } else {
        // Demo data for development
        setSettingsGroups([
          {
            pluginName: 'admin-dashboard',
            title: 'Admin Dashboard Settings',
            description: 'Configure the admin panel',
            schema: [
              { key: 'siteName', type: 'string', label: 'Site Name', description: 'Name shown in admin header', default: 'My Application' },
              { key: 'adminEmail', type: 'email', label: 'Admin Email', description: 'Primary admin contact email', required: true },
              { key: 'theme', type: 'select', label: 'Admin Theme', options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }], default: 'system' },
              { key: 'sidebarCollapsed', type: 'boolean', label: 'Sidebar Collapsed by Default', default: false }
            ]
          }
        ]);
        setSettings({
          'admin-dashboard': {
            siteName: 'My Application',
            adminEmail: '',
            theme: 'system',
            sidebarCollapsed: false
          }
        });
      }
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSettingChange = (pluginName: string, key: string, value: any) => {
    setSettings(prev => ({
      ...prev,
      [pluginName]: {
        ...(prev[pluginName] || {}),
        [key]: value
      }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings })
      });

      if (response.ok) {
        setMessage({ type: 'success', text: 'Settings saved successfully!' });
      } else {
        throw new Error('Failed to save settings');
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save settings. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const renderField = (group: SettingsGroup, field: SettingsSchema) => {
    const value = settings[group.pluginName]?.[field.key] ?? field.default ?? '';

    switch (field.type) {
      case 'boolean':
        return (
          <label className="toggle-field">
            <input
              type="checkbox"
              checked={!!value}
              onChange={(e) => handleSettingChange(group.pluginName, field.key, e.target.checked)}
            />
            <span className="toggle-slider" />
          </label>
        );

      case 'select':
        return (
          <select
            value={value}
            onChange={(e) => handleSettingChange(group.pluginName, field.key, e.target.value)}
            className="field-select"
          >
            {field.options?.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        );

      case 'textarea':
        return (
          <textarea
            value={value}
            onChange={(e) => handleSettingChange(group.pluginName, field.key, e.target.value)}
            placeholder={field.placeholder}
            className="field-textarea"
            rows={4}
          />
        );

      default:
        return (
          <input
            type={field.type === 'email' ? 'email' : field.type === 'number' ? 'number' : 'text'}
            value={value}
            onChange={(e) => handleSettingChange(group.pluginName, field.key, e.target.value)}
            placeholder={field.placeholder}
            className="field-input"
            required={field.required}
          />
        );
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
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Configure your application settings</p>
        </div>
        <div className="header-actions">
          <button className="btn-secondary" onClick={fetchSettings}>
            <RefreshCw size={18} />
            Reset
          </button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            <Save size={18} />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {message && (
        <div className={`message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="settings-groups">
        {settingsGroups.map(group => (
          <div key={group.pluginName} className="settings-group">
            <div className="group-header">
              <h2>{group.title}</h2>
              {group.description && <p>{group.description}</p>}
            </div>

            <div className="group-fields">
              {group.schema.map(field => (
                <div key={field.key} className="field-row">
                  <div className="field-label">
                    <label htmlFor={`${group.pluginName}-${field.key}`}>
                      {field.label}
                      {field.required && <span className="required">*</span>}
                    </label>
                    {field.description && (
                      <p className="field-description">{field.description}</p>
                    )}
                  </div>
                  <div className="field-input-container">
                    {renderField(group, field)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <style jsx>{`
        .settings-page {
          max-width: 900px;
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

        .header-actions {
          display: flex;
          gap: 0.75rem;
        }

        .btn-primary, .btn-secondary {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.25rem;
          border-radius: 0.5rem;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .btn-primary {
          background: #3b82f6;
          color: white;
          border: none;
        }

        .btn-primary:hover:not(:disabled) {
          background: #2563eb;
        }

        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .btn-secondary {
          background: var(--admin-card-bg, white);
          color: #334155;
          border: 1px solid var(--admin-border, #e2e8f0);
        }

        .btn-secondary:hover {
          background: #f8fafc;
        }

        .message {
          padding: 1rem;
          border-radius: 0.5rem;
          margin-bottom: 1.5rem;
          font-size: 0.875rem;
        }

        .message.success {
          background: #dcfce7;
          color: #16a34a;
          border: 1px solid #bbf7d0;
        }

        .message.error {
          background: #fee2e2;
          color: #dc2626;
          border: 1px solid #fecaca;
        }

        .settings-groups {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .settings-group {
          background: var(--admin-card-bg, white);
          border-radius: 0.75rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }

        .group-header {
          padding: 1.25rem 1.5rem;
          border-bottom: 1px solid var(--admin-border, #e2e8f0);
        }

        .group-header h2 {
          font-size: 1.125rem;
          font-weight: 600;
          color: #1e293b;
          margin: 0 0 0.25rem 0;
        }

        .group-header p {
          font-size: 0.875rem;
          color: #64748b;
          margin: 0;
        }

        .group-fields {
          padding: 0.5rem 0;
        }

        .field-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
          padding: 1rem 1.5rem;
          border-bottom: 1px solid var(--admin-border, #e2e8f0);
        }

        .field-row:last-child {
          border-bottom: none;
        }

        .field-label label {
          display: block;
          font-size: 0.875rem;
          font-weight: 500;
          color: #334155;
          margin-bottom: 0.25rem;
        }

        .required {
          color: #dc2626;
          margin-left: 0.25rem;
        }

        .field-description {
          font-size: 0.75rem;
          color: #94a3b8;
          margin: 0;
        }

        .field-input-container {
          display: flex;
          align-items: center;
        }

        .field-input, .field-select, .field-textarea {
          width: 100%;
          padding: 0.625rem 0.875rem;
          border: 1px solid var(--admin-border, #e2e8f0);
          border-radius: 0.375rem;
          font-size: 0.875rem;
          background: white;
          transition: border-color 0.15s ease;
        }

        .field-input:focus, .field-select:focus, .field-textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .toggle-field {
          position: relative;
          display: inline-block;
          width: 44px;
          height: 24px;
        }

        .toggle-field input {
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

        @media (max-width: 768px) {
          .field-row {
            grid-template-columns: 1fr;
            gap: 0.75rem;
          }
        }
      `}</style>
    </div>
  );
}
