/**
 * Cloud Service Client
 *
 * SECURITY PRINCIPLE: Cloud services MUST fail hard, never degrade silently.
 * Silent fallback teaches users they don't need the cloud.
 * Clear failure teaches them what the cloud tier is actually buying.
 */

import { entitlements } from './entitlements.js';

// Use environment variable for API base, defaulting to production
// For local development: AUTODEPLOYBASE_API_URL=http://localhost:4000/v1
const API_BASE = process.env.AUTODEPLOYBASE_API_URL || 'https://api.codenexus.cloud/v1';

// Custom error for cloud service failures
class CloudServiceError extends Error {
  constructor(message, code, suggestion) {
    super(message);
    this.name = 'CloudServiceError';
    this.code = code;
    this.suggestion = suggestion;
  }
}

/**
 * Cloud service client with hard-fail behavior
 */
class CloudClient {
  constructor() {
    this.apiKey = null;
    this.connected = false;
  }

  /**
   * Initialize cloud connection
   * FAILS HARD if cloud services are required but unavailable
   */
  async connect(apiKey) {
    if (!apiKey) {
      throw new CloudServiceError(
        'Cloud API key required',
        'NO_API_KEY',
        'Set your API key with: autodeploybase config set apiKey <your-key>'
      );
    }

    this.apiKey = apiKey;

    // Verify connection
    try {
      const response = await fetch(`${API_BASE}/health`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      this.connected = true;
    } catch (error) {
      throw new CloudServiceError(
        `Failed to connect to cloud services: ${error.message}`,
        'CONNECTION_FAILED',
        'Check your internet connection and API key validity'
      );
    }
  }

  /**
   * Ensure cloud connection is active
   * FAILS HARD - no silent fallback
   */
  requireConnection() {
    if (!this.connected) {
      throw new CloudServiceError(
        'Cloud connection required but not established',
        'NOT_CONNECTED',
        'Call cloudClient.connect(apiKey) first'
      );
    }
  }

  /**
   * Check cloud entitlement for a service
   * FAILS HARD if not entitled
   */
  requireCloudEntitlement(service) {
    const limit = entitlements.getCloudLimit(service);

    if (limit === 0) {
      throw new CloudServiceError(
        `Cloud service '${service}' not available on ${entitlements.getTier()} tier`,
        'NOT_ENTITLED',
        `Upgrade to access cloud ${service}. See: autodeploybase upgrade`
      );
    }

    return limit;
  }

  // ============================================
  // PREVIEW SERVICE
  // ============================================

  /**
   * Create a preview deployment
   * FAILS HARD if:
   * - Not connected to cloud
   * - Not entitled to previews
   * - Preview limit exceeded
   */
  async createPreview(projectConfig) {
    this.requireConnection();
    const limit = this.requireCloudEntitlement('previews');

    // Check usage against limit
    const usage = await this.getPreviewUsage();
    if (limit !== -1 && usage.current >= limit) {
      throw new CloudServiceError(
        `Preview limit reached (${usage.current}/${limit} this month)`,
        'LIMIT_EXCEEDED',
        'Upgrade your plan for more previews. See: autodeploybase upgrade'
      );
    }

    const response = await fetch(`${API_BASE}/previews/create`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(projectConfig)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new CloudServiceError(
        error.message || `Preview creation failed: ${response.status}`,
        error.code || 'PREVIEW_FAILED',
        'Check your project configuration and try again'
      );
    }

    return response.json();
  }

  /**
   * Get preview status
   */
  async getPreviewStatus(previewId) {
    this.requireConnection();
    this.requireCloudEntitlement('previews');

    const response = await fetch(`${API_BASE}/previews/${previewId}/status`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Failed to get preview status: ${response.status}`,
        'STATUS_FAILED',
        'Ensure the preview ID is valid'
      );
    }

    return response.json();
  }

  /**
   * Get preview usage for current billing period
   */
  async getPreviewUsage() {
    this.requireConnection();

    const response = await fetch(`${API_BASE}/previews/usage`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Failed to get usage: ${response.status}`,
        'USAGE_FAILED',
        'Try again later or contact support'
      );
    }

    return response.json();
  }

  /**
   * Delete a preview
   */
  async deletePreview(previewId) {
    this.requireConnection();

    const response = await fetch(`${API_BASE}/previews/${previewId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Failed to delete preview: ${response.status}`,
        'DELETE_FAILED',
        'Ensure you have permission to delete this preview'
      );
    }

    return { success: true };
  }

  // ============================================
  // ANALYTICS SERVICE
  // ============================================

  /**
   * Track generation event
   * FAILS HARD - no silent skip
   */
  async trackGeneration(eventData) {
    this.requireConnection();
    // Analytics available on all tiers but with different retention

    const response = await fetch(`${API_BASE}/analytics/track`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        event: 'generation',
        ...eventData,
        timestamp: new Date().toISOString()
      })
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Analytics tracking failed: ${response.status}`,
        'ANALYTICS_FAILED',
        'This is required for usage tracking. Check your connection.'
      );
    }

    return response.json();
  }

  /**
   * Get analytics dashboard data
   */
  async getAnalytics(options = {}) {
    this.requireConnection();
    this.requireCloudEntitlement('analytics');

    const params = new URLSearchParams(options);
    const response = await fetch(`${API_BASE}/analytics?${params}`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Failed to fetch analytics: ${response.status}`,
        'ANALYTICS_FETCH_FAILED',
        'Check your entitlements and try again'
      );
    }

    return response.json();
  }

  // ============================================
  // TEAM SERVICE
  // ============================================

  /**
   * Get team dashboard data
   * FAILS HARD if team features not entitled
   */
  async getTeamDashboard(teamId) {
    this.requireConnection();
    const memberLimit = this.requireCloudEntitlement('teamMembers');

    if (memberLimit === 1) {
      throw new CloudServiceError(
        'Team features require Team or Enterprise plan',
        'TEAM_NOT_ENTITLED',
        'Upgrade to Team plan for collaboration features. See: autodeploybase upgrade'
      );
    }

    const response = await fetch(`${API_BASE}/teams/${teamId}/dashboard`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Failed to fetch team dashboard: ${response.status}`,
        'TEAM_FETCH_FAILED',
        'Ensure you have access to this team'
      );
    }

    return response.json();
  }

  /**
   * Invite team member
   */
  async inviteTeamMember(teamId, email, role) {
    this.requireConnection();
    const memberLimit = this.requireCloudEntitlement('teamMembers');

    // Check current team size
    const team = await this.getTeamDashboard(teamId);
    if (memberLimit !== -1 && team.members.length >= memberLimit) {
      throw new CloudServiceError(
        `Team member limit reached (${team.members.length}/${memberLimit})`,
        'TEAM_LIMIT_EXCEEDED',
        'Upgrade your plan for more team seats. See: autodeploybase upgrade'
      );
    }

    const response = await fetch(`${API_BASE}/teams/${teamId}/invite`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, role })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new CloudServiceError(
        error.message || `Failed to invite team member: ${response.status}`,
        error.code || 'INVITE_FAILED',
        'Check the email address and try again'
      );
    }

    return response.json();
  }

  // ============================================
  // AUDIT LOG SERVICE
  // ============================================

  /**
   * Get audit logs
   * FAILS HARD if not entitled
   */
  async getAuditLogs(options = {}) {
    this.requireConnection();

    // Audit logs only available on Team+ tiers
    const tier = entitlements.getTier();
    if (tier !== 'team' && tier !== 'enterprise') {
      throw new CloudServiceError(
        'Audit logs require Team or Enterprise plan',
        'AUDIT_NOT_ENTITLED',
        'Upgrade to Team plan for compliance features. See: autodeploybase upgrade'
      );
    }

    const params = new URLSearchParams(options);
    const response = await fetch(`${API_BASE}/audit-logs?${params}`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Failed to fetch audit logs: ${response.status}`,
        'AUDIT_FETCH_FAILED',
        'Check your permissions and try again'
      );
    }

    return response.json();
  }

  /**
   * Export audit logs
   */
  async exportAuditLogs(format = 'json', dateRange = {}) {
    this.requireConnection();

    const tier = entitlements.getTier();
    if (tier !== 'team' && tier !== 'enterprise') {
      throw new CloudServiceError(
        'Audit log export requires Team or Enterprise plan',
        'EXPORT_NOT_ENTITLED',
        'Upgrade to Team plan for compliance features. See: autodeploybase upgrade'
      );
    }

    const response = await fetch(`${API_BASE}/audit-logs/export`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ format, ...dateRange })
    });

    if (!response.ok) {
      throw new CloudServiceError(
        `Failed to export audit logs: ${response.status}`,
        'EXPORT_FAILED',
        'Try again later or reduce the date range'
      );
    }

    return response.json();
  }
}

// Singleton instance
const cloudClient = new CloudClient();

export { cloudClient, CloudClient, CloudServiceError };
export default cloudClient;
