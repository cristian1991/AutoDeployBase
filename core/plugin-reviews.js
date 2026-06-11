/**
 * Plugin Reviews & Ratings
 *
 * Handles plugin reviews and ratings for the community marketplace.
 * Uses HTTP API calls to the cloud server instead of local database.
 */

// API base URL - uses local mock server in development
const API_BASE_URL = process.env.AUTODEPLOYBASE_API_URL || 'http://localhost:4000';

/**
 * Helper function to make authenticated API requests
 * @param {string} endpoint - API endpoint path
 * @param {Object} options - Request options
 * @returns {Promise<Response>}
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  // Add authorization if license key is provided
  if (options.licenseKey) {
    headers['Authorization'] = `Bearer ${options.licenseKey}`;
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || error.message || `API error: ${response.status}`);
  }

  return response.json();
}

/**
 * Create a review for a plugin
 * @param {Object} data - Review data
 * @returns {Promise<Object>} Created review
 */
export async function createReview(data) {
  const { pluginName, licenseKey, rating, comment, authorName } = data;

  // Validate rating
  if (rating < 1 || rating > 5) {
    throw new Error('Rating must be between 1 and 5');
  }

  const review = await apiRequest(`/v1/plugins/${pluginName}/reviews`, {
    method: 'POST',
    licenseKey,
    body: JSON.stringify({
      rating,
      comment,
      authorName
    })
  });

  return review;
}

/**
 * Get reviews for a plugin
 * @param {string} pluginName - Plugin name
 * @param {Object} options - Query options
 * @returns {Promise<Array>} Reviews list
 */
export async function getPluginReviews(pluginName, options = {}) {
  const { page = 1, limit = 20, sortBy = 'recent', licenseKey } = options;

  const queryParams = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    sort: sortBy
  });

  const response = await apiRequest(`/v1/plugins/${pluginName}/reviews?${queryParams}`, {
    licenseKey
  });

  return response;
}

/**
 * Update plugin rating
 * This is now handled by the server, no-op here
 * @param {string} pluginName - Plugin name
 * @returns {Promise<void>}
 */
export async function updatePluginRating(_pluginName) {
  // Ratings are calculated server-side, no action needed here
}

/**
 * Mark review as helpful
 * @param {string} reviewId - Review ID
 * @param {string} licenseKey - User's license key
 * @returns {Promise<Object>} Updated review
 */
export async function markHelpful(reviewId, licenseKey) {
  // Get plugin name from the review (we need to make the API call)
  // For now, we'll pass the review ID and let the server handle it
  const review = await apiRequest(`/v1/plugins/_placeholder/reviews/${reviewId}/helpful`, {
    method: 'POST',
    licenseKey,
    body: JSON.stringify({})
  });

  return review;
}

/**
 * Delete a review
 * @param {string} reviewId - Review ID
 * @param {string} licenseKey - User's license key (must match review author)
 * @returns {Promise<void>}
 */
export async function deleteReview(reviewId, licenseKey) {
  await apiRequest(`/v1/plugins/_placeholder/reviews/${reviewId}`, {
    method: 'DELETE',
    licenseKey
  });
}

/**
 * Get plugin stats (ratings, reviews, downloads)
 * @param {string} pluginName - Plugin name
 * @returns {Promise<Object>} Plugin statistics
 */
export async function getPluginStats(pluginName) {
  const stats = await apiRequest(`/v1/plugins/${pluginName}/stats`);

  return stats;
}

/**
 * Get user's reviews
 * @param {string} licenseKey - User's license key
 * @returns {Promise<Array>} User's reviews
 */
export async function getUserReviews(_licenseKey) {
  // In a full implementation, we'd have an endpoint to get user's reviews
  // For now, return empty array as this isn't critical for setup wizard
  return [];
}

export default {
  createReview,
  getPluginReviews,
  markHelpful,
  deleteReview,
  getPluginStats,
  getUserReviews
};
