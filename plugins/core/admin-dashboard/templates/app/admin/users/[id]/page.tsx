'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Save, Trash2, Shield, Mail, Calendar, ShoppingBag, Key } from 'lucide-react';

interface User {
  id: string;
  email: string;
  name: string | null;
  role: string;
  image: string | null;
  createdAt: string;
  emailVerified: string | null;
  _count?: {
    purchases: number;
    licenses: number;
  };
}

export default function UserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = params.id as string;

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('USER');

  useEffect(() => {
    fetchUser();
  }, [userId]);

  const fetchUser = async () => {
    try {
      const response = await fetch(`/api/admin/users/${userId}`);
      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
        setName(data.user.name || '');
        setEmail(data.user.email);
        setRole(data.user.role);
      } else if (response.status === 404) {
        setError('User not found');
      } else {
        setError('Failed to load user');
      }
    } catch (err) {
      setError('Failed to load user');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role })
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
        // Show success message or toast
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to update user');
      }
    } catch (err) {
      setError('Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        router.push('/admin/users');
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to delete user');
      }
    } catch (err) {
      setError('Failed to delete user');
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="error-container">
        <h2>Error</h2>
        <p>{error}</p>
        <button onClick={() => router.push('/admin/users')} className="btn-secondary">
          <ArrowLeft size={18} />
          Back to Users
        </button>
      </div>
    );
  }

  return (
    <div className="user-detail-page">
      <div className="page-header">
        <button onClick={() => router.push('/admin/users')} className="btn-back">
          <ArrowLeft size={18} />
          Back to Users
        </button>
        <div className="header-actions">
          <button onClick={handleDelete} className="btn-danger">
            <Trash2 size={18} />
            Delete User
          </button>
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            <Save size={18} />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="content-grid">
        <div className="main-content">
          <div className="card">
            <h2>User Information</h2>

            <div className="form-group">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Enter name"
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Enter email"
              />
            </div>

            <div className="form-group">
              <label htmlFor="role">Role</label>
              <select id="role" value={role} onChange={e => setRole(e.target.value)}>
                <option value="USER">User</option>
                <option value="ADMIN">Admin</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            </div>
          </div>
        </div>

        <div className="sidebar">
          <div className="card">
            <h3>Account Details</h3>

            <div className="detail-item">
              <div className="detail-icon">
                <Calendar size={18} />
              </div>
              <div className="detail-content">
                <span className="detail-label">Created</span>
                <span className="detail-value">
                  {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                </span>
              </div>
            </div>

            <div className="detail-item">
              <div className="detail-icon">
                <Mail size={18} />
              </div>
              <div className="detail-content">
                <span className="detail-label">Email Verified</span>
                <span className="detail-value">
                  {user?.emailVerified
                    ? new Date(user.emailVerified).toLocaleDateString()
                    : 'Not verified'}
                </span>
              </div>
            </div>

            <div className="detail-item">
              <div className="detail-icon">
                <Shield size={18} />
              </div>
              <div className="detail-content">
                <span className="detail-label">Role</span>
                <span className={`role-badge role-${user?.role?.toLowerCase()}`}>{user?.role}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3>Activity</h3>

            <div className="detail-item">
              <div className="detail-icon">
                <ShoppingBag size={18} />
              </div>
              <div className="detail-content">
                <span className="detail-label">Purchases</span>
                <span className="detail-value">{user?._count?.purchases || 0}</span>
              </div>
            </div>

            <div className="detail-item">
              <div className="detail-icon">
                <Key size={18} />
              </div>
              <div className="detail-content">
                <span className="detail-label">Licenses</span>
                <span className="detail-value">{user?._count?.licenses || 0}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .user-detail-page {
          max-width: 1200px;
          margin: 0 auto;
        }

        .page-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2rem;
        }

        .btn-back {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 1rem;
          background: transparent;
          border: none;
          color: #64748b;
          font-size: 0.875rem;
          cursor: pointer;
          transition: color 0.15s ease;
        }

        .btn-back:hover {
          color: #334155;
        }

        .header-actions {
          display: flex;
          gap: 1rem;
        }

        .btn-primary,
        .btn-danger,
        .btn-secondary {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.25rem;
          border-radius: 0.5rem;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.15s ease;
          border: none;
        }

        .btn-primary {
          background: #3b82f6;
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          background: #2563eb;
        }

        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .btn-danger {
          background: #fee2e2;
          color: #dc2626;
        }

        .btn-danger:hover {
          background: #fecaca;
        }

        .btn-secondary {
          background: white;
          color: #334155;
          border: 1px solid #e2e8f0;
        }

        .error-banner {
          background: #fee2e2;
          color: #dc2626;
          padding: 1rem;
          border-radius: 0.5rem;
          margin-bottom: 1.5rem;
        }

        .content-grid {
          display: grid;
          grid-template-columns: 1fr 360px;
          gap: 1.5rem;
        }

        @media (max-width: 1024px) {
          .content-grid {
            grid-template-columns: 1fr;
          }
        }

        .card {
          background: var(--admin-card-bg, white);
          border-radius: 0.75rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          padding: 1.5rem;
          margin-bottom: 1.5rem;
        }

        .card h2 {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1e293b;
          margin: 0 0 1.5rem 0;
        }

        .card h3 {
          font-size: 1rem;
          font-weight: 600;
          color: #1e293b;
          margin: 0 0 1rem 0;
        }

        .form-group {
          margin-bottom: 1.25rem;
        }

        .form-group label {
          display: block;
          font-size: 0.875rem;
          font-weight: 500;
          color: #374151;
          margin-bottom: 0.5rem;
        }

        .form-group input,
        .form-group select {
          width: 100%;
          padding: 0.75rem 1rem;
          border: 1px solid var(--admin-border, #e2e8f0);
          border-radius: 0.5rem;
          font-size: 0.875rem;
          color: #1e293b;
          background: var(--admin-input-bg, white);
          transition:
            border-color 0.15s ease,
            box-shadow 0.15s ease;
        }

        .form-group input:focus,
        .form-group select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .detail-item {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
          padding: 0.75rem 0;
          border-bottom: 1px solid var(--admin-border, #f1f5f9);
        }

        .detail-item:last-child {
          border-bottom: none;
        }

        .detail-icon {
          width: 36px;
          height: 36px;
          background: #f8fafc;
          border-radius: 0.375rem;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #64748b;
          flex-shrink: 0;
        }

        .detail-content {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
        }

        .detail-label {
          font-size: 0.75rem;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .detail-value {
          font-size: 0.875rem;
          color: #1e293b;
          font-weight: 500;
        }

        .role-badge {
          display: inline-flex;
          padding: 0.25rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .role-user {
          background: #dbeafe;
          color: #1d4ed8;
        }

        .role-admin {
          background: #fef3c7;
          color: #b45309;
        }

        .role-super_admin {
          background: #fce7f3;
          color: #be185d;
        }

        .loading-container,
        .error-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 400px;
          text-align: center;
        }

        .error-container h2 {
          color: #dc2626;
          margin-bottom: 0.5rem;
        }

        .error-container p {
          color: #64748b;
          margin-bottom: 1.5rem;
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
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
