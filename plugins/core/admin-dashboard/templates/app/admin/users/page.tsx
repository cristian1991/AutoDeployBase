'use client';

import { useEffect, useState } from 'react';
import { Search, Filter, MoreVertical, UserPlus, Mail, Shield, Trash2 } from 'lucide-react';

interface User {
  id: string;
  email: string;
  name: string | null;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  createdAt: string;
  image: string | null;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/admin/users');
      if (response.ok) {
        const data = await response.json();
        setUsers(data.users || []);
      } else {
        // Demo data for development
        setUsers([
          { id: '1', email: 'admin@example.com', name: 'Admin User', role: 'ADMIN', createdAt: '2024-01-15', image: null },
          { id: '2', email: 'john@example.com', name: 'John Doe', role: 'USER', createdAt: '2024-01-20', image: null },
          { id: '3', email: 'jane@example.com', name: 'Jane Smith', role: 'USER', createdAt: '2024-01-22', image: null }
        ]);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.email.toLowerCase().includes(search.toLowerCase()) ||
      user.name?.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      });

      if (response.ok) {
        setUsers(users.map(u => 
          u.id === userId ? { ...u, role: newRole as User['role'] } : u
        ));
      }
    } catch (error) {
      console.error('Failed to update user role:', error);
    }
    setSelectedUser(null);
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this user?')) return;

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setUsers(users.filter(u => u.id !== userId));
      }
    } catch (error) {
      console.error('Failed to delete user:', error);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'SUPER_ADMIN': return '#dc2626';
      case 'ADMIN': return '#7c3aed';
      default: return '#64748b';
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
    <div className="users-page">
      <div className="page-header">
        <div>
          <h1>Users</h1>
          <p>Manage user accounts and permissions</p>
        </div>
        <button className="btn-primary">
          <UserPlus size={18} />
          Add User
        </button>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <Filter size={18} />
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="all">All Roles</option>
            <option value="USER">User</option>
            <option value="ADMIN">Admin</option>
            <option value="SUPER_ADMIN">Super Admin</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="table-container">
        <table className="users-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map(user => (
              <tr key={user.id}>
                <td>
                  <div className="user-info">
                    <div className="user-avatar">
                      {user.image ? (
                        <img src={user.image} alt={user.name || 'User'} />
                      ) : (
                        <span>{(user.name || user.email)[0].toUpperCase()}</span>
                      )}
                    </div>
                    <div>
                      <p className="user-name">{user.name || 'No name'}</p>
                      <p className="user-email">{user.email}</p>
                    </div>
                  </div>
                </td>
                <td>
                  <span 
                    className="role-badge"
                    style={{ backgroundColor: `${getRoleBadgeColor(user.role)}20`, color: getRoleBadgeColor(user.role) }}
                  >
                    {user.role.replace('_', ' ')}
                  </span>
                </td>
                <td className="date-cell">
                  {new Date(user.createdAt).toLocaleDateString()}
                </td>
                <td>
                  <div className="actions">
                    <button 
                      className="action-btn"
                      onClick={() => setSelectedUser(selectedUser === user.id ? null : user.id)}
                    >
                      <MoreVertical size={18} />
                    </button>
                    {selectedUser === user.id && (
                      <div className="action-menu">
                        <button onClick={() => window.location.href = `mailto:${user.email}`}>
                          <Mail size={16} /> Email User
                        </button>
                        <button onClick={() => handleRoleChange(user.id, user.role === 'ADMIN' ? 'USER' : 'ADMIN')}>
                          <Shield size={16} /> {user.role === 'ADMIN' ? 'Remove Admin' : 'Make Admin'}
                        </button>
                        <button className="danger" onClick={() => handleDeleteUser(user.id)}>
                          <Trash2 size={16} /> Delete User
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredUsers.length === 0 && (
          <div className="empty-state">
            <p>No users found</p>
          </div>
        )}
      </div>

      <style jsx>{`
        .users-page {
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

        .btn-primary {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.25rem;
          background: #3b82f6;
          color: white;
          border: none;
          border-radius: 0.5rem;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .btn-primary:hover {
          background: #2563eb;
        }

        .filters-bar {
          display: flex;
          gap: 1rem;
          margin-bottom: 1.5rem;
        }

        .search-box {
          flex: 1;
          position: relative;
          max-width: 400px;
        }

        .search-icon {
          position: absolute;
          left: 1rem;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
        }

        .search-box input {
          width: 100%;
          padding: 0.75rem 1rem 0.75rem 2.75rem;
          border: 1px solid var(--admin-border, #e2e8f0);
          border-radius: 0.5rem;
          font-size: 0.875rem;
          background: var(--admin-card-bg, white);
        }

        .filter-group {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0 1rem;
          background: var(--admin-card-bg, white);
          border: 1px solid var(--admin-border, #e2e8f0);
          border-radius: 0.5rem;
          color: #64748b;
        }

        .filter-group select {
          border: none;
          background: transparent;
          padding: 0.75rem 0;
          font-size: 0.875rem;
          cursor: pointer;
        }

        .table-container {
          background: var(--admin-card-bg, white);
          border-radius: 0.75rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }

        .users-table {
          width: 100%;
          border-collapse: collapse;
        }

        .users-table th {
          text-align: left;
          padding: 1rem 1.5rem;
          font-size: 0.75rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
          background: #f8fafc;
          border-bottom: 1px solid var(--admin-border, #e2e8f0);
        }

        .users-table td {
          padding: 1rem 1.5rem;
          border-bottom: 1px solid var(--admin-border, #e2e8f0);
        }

        .users-table tr:last-child td {
          border-bottom: none;
        }

        .user-info {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .user-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #e2e8f0;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          font-weight: 600;
          color: #64748b;
        }

        .user-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .user-name {
          font-weight: 500;
          color: #1e293b;
          margin: 0;
        }

        .user-email {
          font-size: 0.875rem;
          color: #64748b;
          margin: 0;
        }

        .role-badge {
          display: inline-block;
          padding: 0.25rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .date-cell {
          color: #64748b;
          font-size: 0.875rem;
        }

        .actions {
          position: relative;
        }

        .action-btn {
          background: transparent;
          border: none;
          padding: 0.5rem;
          cursor: pointer;
          color: #64748b;
          border-radius: 0.375rem;
        }

        .action-btn:hover {
          background: #f1f5f9;
        }

        .action-menu {
          position: absolute;
          right: 0;
          top: 100%;
          background: white;
          border: 1px solid var(--admin-border, #e2e8f0);
          border-radius: 0.5rem;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          z-index: 10;
          min-width: 160px;
        }

        .action-menu button {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          width: 100%;
          padding: 0.75rem 1rem;
          border: none;
          background: transparent;
          font-size: 0.875rem;
          color: #334155;
          cursor: pointer;
          text-align: left;
        }

        .action-menu button:hover {
          background: #f8fafc;
        }

        .action-menu button.danger {
          color: #dc2626;
        }

        .empty-state {
          padding: 3rem;
          text-align: center;
          color: #64748b;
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
      `}</style>
    </div>
  );
}
