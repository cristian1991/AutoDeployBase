'use client';

import { useEffect, useState } from 'react';
import { Users, ShoppingCart, Activity, TrendingUp, KeyRound, BookOpen } from 'lucide-react';

interface DashboardStats {
  users: number;
  plugins: number;
  orders: number;
  revenue: number;
}

interface RecentActivity {
  id: string;
  type: string;
  message: string;
  timestamp: string;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    users: 0,
    plugins: 0,
    orders: 0,
    revenue: 0
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // In production, fetch from API
    const fetchDashboardData = async () => {
      try {
        // Simulated data - replace with actual API calls
        setStats({
          users: 1234,
          plugins: 29,
          orders: 456,
          revenue: 12345
        });

        setRecentActivity([
          { id: '1', type: 'user', message: 'New user registered: john@example.com', timestamp: '5 minutes ago' },
          { id: '2', type: 'order', message: 'New purchase: Theme Editor plugin', timestamp: '12 minutes ago' },
          { id: '3', type: 'plugin', message: 'Plugin updated: CMS Editor v1.2.0', timestamp: '1 hour ago' },
          { id: '4', type: 'user', message: 'User upgraded to Pro: jane@example.com', timestamp: '2 hours ago' }
        ]);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const statCards = [
    { label: 'Total Users', value: stats.users, icon: Users, color: '#3b82f6' },
    { label: 'Active Plugins', value: stats.plugins, icon: Activity, color: '#10b981' },
    { label: 'Orders', value: stats.orders, icon: ShoppingCart, color: '#f59e0b' },
    { label: 'Revenue', value: `$${stats.revenue.toLocaleString()}`, icon: TrendingUp, color: '#8b5cf6' }
  ];

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
        <p>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Welcome to ADB Admin. This dashboard centralizes plugins, purchases, licenses, settings, and docs.</p>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="stat-card">
              <div className="stat-icon" style={{ backgroundColor: `${stat.color}20`, color: stat.color }}>
                <Icon size={24} />
              </div>
              <div className="stat-content">
                <p className="stat-label">{stat.label}</p>
                <p className="stat-value">{stat.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Content Grid */}
      <div className="content-grid">
        {/* Recent Activity */}
        <div className="card">
          <div className="card-header">
            <h2>Recent Activity</h2>
          </div>
          <div className="card-content">
            <ul className="activity-list">
              {recentActivity.map((activity) => (
                <li key={activity.id} className="activity-item">
                  <div className="activity-dot" />
                  <div className="activity-content">
                    <p className="activity-message">{activity.message}</p>
                    <span className="activity-time">{activity.timestamp}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="card">
          <div className="card-header">
            <h2>Quick Actions</h2>
          </div>
          <div className="card-content">
            <div className="quick-actions">
              <a href="/admin/users" className="action-btn">
                <Users size={18} />
                Manage Users
              </a>
              <a href="/admin/plugins" className="action-btn">
                <Activity size={18} />
                Manage Plugins
              </a>
              <a href="/admin/settings" className="action-btn">
                <TrendingUp size={18} />
                View Settings
              </a>
              <a href="/admin/purchases" className="action-btn">
                <ShoppingCart size={18} />
                Review Purchases
              </a>
              <a href="/admin/licenses" className="action-btn">
                <KeyRound size={18} />
                Manage Licenses
              </a>
              <a href="/admin/docs" className="action-btn">
                <BookOpen size={18} />
                Open Docs
              </a>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .dashboard {
          max-width: 1400px;
          margin: 0 auto;
        }

        .page-header {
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

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }

        .stat-card {
          background: var(--admin-card-bg, white);
          border-radius: 0.75rem;
          padding: 1.5rem;
          display: flex;
          align-items: center;
          gap: 1rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }

        .stat-icon {
          width: 48px;
          height: 48px;
          border-radius: 0.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .stat-label {
          font-size: 0.875rem;
          color: #64748b;
          margin: 0 0 0.25rem 0;
        }

        .stat-value {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1e293b;
          margin: 0;
        }

        .content-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
          gap: 1.5rem;
        }

        .card {
          background: var(--admin-card-bg, white);
          border-radius: 0.75rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }

        .card-header {
          padding: 1rem 1.5rem;
          border-bottom: 1px solid var(--admin-border, #e2e8f0);
        }

        .card-header h2 {
          font-size: 1rem;
          font-weight: 600;
          color: #1e293b;
          margin: 0;
        }

        .card-content {
          padding: 1.5rem;
        }

        .activity-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }

        .activity-item {
          display: flex;
          gap: 0.75rem;
          padding: 0.75rem 0;
          border-bottom: 1px solid var(--admin-border, #e2e8f0);
        }

        .activity-item:last-child {
          border-bottom: none;
        }

        .activity-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #3b82f6;
          margin-top: 0.5rem;
          flex-shrink: 0;
        }

        .activity-message {
          font-size: 0.875rem;
          color: #334155;
          margin: 0 0 0.25rem 0;
        }

        .activity-time {
          font-size: 0.75rem;
          color: #94a3b8;
        }

        .quick-actions {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .action-btn {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.75rem 1rem;
          background: #f8fafc;
          border-radius: 0.5rem;
          text-decoration: none;
          color: #334155;
          font-size: 0.875rem;
          transition: background 0.15s ease;
        }

        .action-btn:hover {
          background: #e2e8f0;
        }

        .loading-container {
          display: flex;
          flex-direction: column;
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
          .content-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
