/**
 * Webhook Executor
 *
 * Executes webhook calls to external services.
 * Supports retries, timeouts, and signature verification.
 */

import crypto from 'crypto';

// Default configuration
const DEFAULT_TIMEOUT = 30000;
const DEFAULT_RETRIES = 3;
const RETRY_DELAYS = [1000, 5000, 15000]; // Exponential backoff

/**
 * Execute a webhook call
 * @param {Object} options - Webhook options
 * @param {string} options.url - Webhook URL
 * @param {string} options.method - HTTP method (default: POST)
 * @param {Object} options.headers - Custom headers
 * @param {Object} options.data - Payload data
 * @param {number} options.timeout - Request timeout in ms
 * @param {number} options.retries - Number of retry attempts
 * @param {string} options.secret - Signing secret for HMAC signature
 * @returns {Promise<Object>} Webhook result
 */
export async function executeWebhook(options) {
  const {
    url,
    method = 'POST',
    headers = {},
    data,
    timeout = DEFAULT_TIMEOUT,
    retries = DEFAULT_RETRIES,
    secret
  } = options;

  const payload = JSON.stringify(data);

  // Build headers
  const requestHeaders = {
    'Content-Type': 'application/json',
    'User-Agent': 'AutoDeployBase-Webhook/1.0',
    'X-Webhook-Timestamp': Date.now().toString(),
    ...headers
  };

  // Add HMAC signature if secret provided
  if (secret) {
    const signature = createWebhookSignature(payload, secret, requestHeaders['X-Webhook-Timestamp']);
    requestHeaders['X-Webhook-Signature'] = signature;
  }

  let lastError = null;
  let attempt = 0;

  while (attempt <= retries) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: method !== 'GET' ? payload : undefined,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const responseBody = await response.text();
      let responseData;

      try {
        responseData = JSON.parse(responseBody);
      } catch {
        responseData = responseBody;
      }

      if (!response.ok) {
        throw new WebhookError(
          `Webhook returned ${response.status}: ${response.statusText}`,
          response.status,
          responseData
        );
      }

      return {
        success: true,
        status: response.status,
        data: responseData,
        attempts: attempt + 1
      };

    } catch (error) {
      lastError = error;
      attempt++;

      // Don't retry on client errors (4xx)
      if (error instanceof WebhookError && error.status >= 400 && error.status < 500) {
        break;
      }

      // Don't retry if we've exhausted attempts
      if (attempt > retries) {
        break;
      }

      // Wait before retrying
      const delay = RETRY_DELAYS[attempt - 1] || RETRY_DELAYS[RETRY_DELAYS.length - 1];
      console.log(`[Webhook] Retry ${attempt}/${retries} in ${delay}ms for ${url}`);
      await sleep(delay);
    }
  }

  // All retries exhausted
  return {
    success: false,
    error: lastError?.message || 'Webhook execution failed',
    status: lastError instanceof WebhookError ? lastError.status : null,
    data: lastError instanceof WebhookError ? lastError.data : null,
    attempts: attempt
  };
}

/**
 * Create HMAC signature for webhook payload
 * @param {string} payload - JSON payload
 * @param {string} secret - Signing secret
 * @param {string} timestamp - Request timestamp
 * @returns {string} HMAC signature
 */
export function createWebhookSignature(payload, secret, timestamp) {
  const signatureBase = `${timestamp}.${payload}`;
  return 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(signatureBase)
    .digest('hex');
}

/**
 * Verify incoming webhook signature
 * @param {string} payload - Raw request body
 * @param {string} signature - Received signature header
 * @param {string} secret - Shared secret
 * @param {string} timestamp - Received timestamp header
 * @param {number} maxAge - Maximum age in seconds (default: 300)
 * @returns {boolean} Whether signature is valid
 */
export function verifyWebhookSignature(payload, signature, secret, timestamp, maxAge = 300) {
  // Check timestamp freshness
  const receivedTime = parseInt(timestamp, 10);
  const now = Date.now();

  if (isNaN(receivedTime) || Math.abs(now - receivedTime) > maxAge * 1000) {
    return false;
  }

  // Verify signature
  const expectedSignature = createWebhookSignature(payload, secret, timestamp);

  // Timing-safe comparison
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  } catch {
    return false;
  }
}

/**
 * Custom webhook error
 */
class WebhookError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'WebhookError';
    this.status = status;
    this.data = data;
  }
}

/**
 * Sleep helper
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create a webhook endpoint handler (for receiving webhooks)
 * @param {Object} options - Handler options
 * @param {string} options.secret - Signing secret for verification
 * @param {Function} options.handler - Handler function
 * @returns {Function} Express middleware
 */
export function createWebhookHandler(options) {
  const { secret, handler } = options;

  return async (req, res) => {
    try {
      // Get raw body for signature verification
      const rawBody = typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body);

      // Verify signature if secret is configured
      if (secret) {
        const signature = req.headers['x-webhook-signature'];
        const timestamp = req.headers['x-webhook-timestamp'];

        if (!signature || !timestamp) {
          return res.status(401).json({ error: 'Missing signature headers' });
        }

        if (!verifyWebhookSignature(rawBody, signature, secret, timestamp)) {
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }

      // Parse body if needed
      const data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

      // Execute handler
      const result = await handler(data, req);

      res.json({ success: true, result });

    } catch (error) {
      console.error('[Webhook Handler Error]', error);
      res.status(500).json({ error: error.message });
    }
  };
}

export default {
  executeWebhook,
  createWebhookSignature,
  verifyWebhookSignature,
  createWebhookHandler,
  WebhookError
};
