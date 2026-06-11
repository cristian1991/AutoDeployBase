/**
 * Trigger System
 *
 * Event-driven automation for generated projects.
 * Based on patterns from Odonto project but generalized for any use case.
 *
 * Triggers execute actions in response to events:
 * - entity.created / entity.updated / entity.deleted
 * - user.registered / user.verified
 * - payment.completed / subscription.changed
 * - Custom events via triggerEvent()
 *
 * Actions:
 * - generate-pdf: Create PDF from template
 * - send-email: Send email with optional attachments
 * - webhook: Call external URL
 * - function: Execute custom function
 */

import { generatePDFFromTemplate } from './pdf-generator.js';
import { sendEmail } from './email-sender.js';
import { executeWebhook } from './webhook-executor.js';

// Registered triggers from config
let registeredTriggers = [];

/**
 * Initialize trigger system from config
 * @param {Object[]} triggers - Trigger definitions from autodeploy.config.json
 */
export function initializeTriggers(triggers = []) {
  registeredTriggers = triggers.map(trigger => ({
    ...trigger,
    id: trigger.name || `trigger_${Date.now()}_${Math.random().toString(36).slice(2)}`
  }));

  console.log(`[Triggers] Initialized ${registeredTriggers.length} triggers`);
}

/**
 * Fire an event and execute matching triggers
 * @param {string} eventName - Event name (e.g., 'user.registered', 'order.created')
 * @param {Object} data - Event data passed to triggers
 * @param {Object} context - Execution context (prisma, user, etc.)
 * @returns {Promise<Object[]>} Results from all executed triggers
 */
export async function triggerEvent(eventName, data, context = {}) {
  const matchingTriggers = registeredTriggers.filter(t => {
    // Match exact event or wildcard
    if (t.event === eventName) return true;
    if (t.event.endsWith('.*')) {
      const prefix = t.event.slice(0, -2);
      return eventName.startsWith(prefix);
    }
    return false;
  });

  if (matchingTriggers.length === 0) {
    return [];
  }

  console.log(`[Triggers] Event '${eventName}' matched ${matchingTriggers.length} triggers`);

  const results = [];

  for (const trigger of matchingTriggers) {
    try {
      // Check conditions if defined
      if (trigger.conditions && !evaluateConditions(trigger.conditions, data)) {
        console.log(`[Triggers] Skipping '${trigger.name}' - conditions not met`);
        continue;
      }

      const result = await executeTriggerAction(trigger, data, context);
      results.push({
        triggerId: trigger.id,
        triggerName: trigger.name,
        event: eventName,
        success: true,
        result
      });

    } catch (error) {
      console.error(`[Triggers] Error in '${trigger.name}':`, error.message);
      results.push({
        triggerId: trigger.id,
        triggerName: trigger.name,
        event: eventName,
        success: false,
        error: error.message
      });
    }
  }

  return results;
}

/**
 * Execute a trigger action
 * @param {Object} trigger - Trigger definition
 * @param {Object} data - Event data
 * @param {Object} context - Execution context
 */
async function executeTriggerAction(trigger, data, context) {
  const { action } = trigger;

  switch (action.type) {
  case 'generate-pdf': {
    const pdfResult = await generatePDFFromTemplate({
      templateName: action.template,
      data,
      context
    });

    // If email should be sent with PDF attached
    if (action.attachPdf && action.to) {
      const recipient = resolveTemplateVariable(action.to, data);
      await sendEmail({
        to: recipient,
        subject: action.subject || `Document: ${action.template}`,
        template: action.emailTemplate || 'pdf-attachment',
        data,
        attachments: [{
          filename: pdfResult.filename,
          content: pdfResult.buffer
        }]
      });
    }

    return pdfResult;
  }

  case 'send-email': {
    const recipient = resolveTemplateVariable(action.to, data);
    return await sendEmail({
      to: recipient,
      subject: resolveTemplateVariable(action.subject || '', data),
      template: action.template,
      data,
      attachments: action.attachments
    });
  }

  case 'webhook': {
    return await executeWebhook({
      url: action.url,
      method: action.method || 'POST',
      headers: action.headers,
      data,
      timeout: action.timeout || 30000
    });
  }

  case 'function': {
    // Execute custom function if registered
    const fn = context.functions?.[action.function];
    if (!fn) {
      throw new Error(`Function '${action.function}' not found in context`);
    }
    return await fn(data, context);
  }

  default:
    throw new Error(`Unknown action type: ${action.type}`);
  }
}

/**
 * Evaluate trigger conditions
 * @param {Object} conditions - Condition definitions
 * @param {Object} data - Data to evaluate against
 * @returns {boolean}
 */
function evaluateConditions(conditions, data) {
  for (const [key, expected] of Object.entries(conditions)) {
    const actual = getNestedValue(data, key);

    if (typeof expected === 'object' && expected !== null) {
      // Complex conditions
      if (expected.$eq !== undefined && actual !== expected.$eq) return false;
      if (expected.$ne !== undefined && actual === expected.$ne) return false;
      if (expected.$gt !== undefined && actual <= expected.$gt) return false;
      if (expected.$gte !== undefined && actual < expected.$gte) return false;
      if (expected.$lt !== undefined && actual >= expected.$lt) return false;
      if (expected.$lte !== undefined && actual > expected.$lte) return false;
      if (expected.$in !== undefined && !expected.$in.includes(actual)) return false;
      if (expected.$nin !== undefined && expected.$nin.includes(actual)) return false;
      if (expected.$exists !== undefined && (actual !== undefined) !== expected.$exists) return false;
    } else {
      // Simple equality
      if (actual !== expected) return false;
    }
  }

  return true;
}

/**
 * Resolve template variable like {{user.email}}
 * @param {string} template - Template string
 * @param {Object} data - Data object
 * @returns {string}
 */
function resolveTemplateVariable(template, data) {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
    const value = getNestedValue(data, path.trim());
    return value !== undefined ? String(value) : match;
  });
}

/**
 * Get nested value from object using dot notation
 * @param {Object} obj - Source object
 * @param {string} path - Dot-notation path
 * @returns {*}
 */
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

/**
 * Register a custom trigger at runtime
 * @param {Object} trigger - Trigger definition
 */
export function registerTrigger(trigger) {
  const id = trigger.name || `trigger_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  registeredTriggers.push({ ...trigger, id });
  return id;
}

/**
 * Unregister a trigger
 * @param {string} triggerId - Trigger ID to remove
 */
export function unregisterTrigger(triggerId) {
  registeredTriggers = registeredTriggers.filter(t => t.id !== triggerId);
}

/**
 * Get all registered triggers
 * @returns {Object[]}
 */
export function getRegisteredTriggers() {
  return [...registeredTriggers];
}

export default {
  initializeTriggers,
  triggerEvent,
  registerTrigger,
  unregisterTrigger,
  getRegisteredTriggers
};
