/**
 * PDF Generator
 *
 * Template-based PDF generation using Puppeteer.
 * Based on Odonto pdf-renderer patterns but generalized.
 *
 * Features:
 * - HTML template rendering with variable substitution
 * - Support for sections: heading, text, field, checkbox, table
 * - Automatic date/currency formatting
 * - Snapshot data support for legal compliance
 */

import puppeteer from 'puppeteer';
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import crypto from 'crypto';

// Template cache
const templateCache = new Map();

/**
 * Generate PDF from a named template
 * @param {Object} options - Generation options
 * @param {string} options.templateName - Template name to use
 * @param {Object} options.data - Data for template variables
 * @param {Object} options.context - Execution context (prisma, etc.)
 * @returns {Promise<Object>} PDF result with buffer and metadata
 */
export async function generatePDFFromTemplate(options) {
  const { templateName, data, context } = options;

  // Load template (from DB or file)
  const template = await loadTemplate(templateName, context);

  if (!template) {
    throw new Error(`Template '${templateName}' not found`);
  }

  // Merge data with any snapshot data for consistency
  const mergedData = {
    ...data.snapshot_data,
    ...data,
    generatedAt: new Date().toISOString()
  };

  // Render template to HTML
  const html = renderTemplateToHTML(template, mergedData);

  // Generate PDF from HTML
  const pdfBuffer = await generatePDFFromHTML(html, template.options || {});

  // Generate filename
  const timestamp = Date.now();
  const hash = crypto.createHash('md5').update(templateName + timestamp).digest('hex').slice(0, 8);
  const filename = `${templateName.replace(/\s+/g, '_')}_${hash}.pdf`;

  return {
    buffer: pdfBuffer,
    filename,
    templateName,
    generatedAt: new Date().toISOString(),
    dataChecksum: crypto.createHash('sha256').update(JSON.stringify(mergedData)).digest('hex')
  };
}

/**
 * Load template definition
 * @param {string} templateName - Template name
 * @param {Object} context - Context with prisma
 * @returns {Promise<Object>} Template definition
 */
async function loadTemplate(templateName, context) {
  // Check cache first
  if (templateCache.has(templateName)) {
    return templateCache.get(templateName);
  }

  // Try loading from database
  if (context?.prisma) {
    try {
      const dbTemplate = await context.prisma.pdfTemplate?.findFirst({
        where: {
          name: templateName,
          is_active: true
        }
      });

      if (dbTemplate) {
        const template = {
          name: dbTemplate.name,
          sections: dbTemplate.template_data?.sections || [],
          header: dbTemplate.template_data?.header,
          footer: dbTemplate.template_data?.footer,
          options: dbTemplate.template_data?.options || {}
        };
        templateCache.set(templateName, template);
        return template;
      }
    } catch (error) {
      // Database not available or table doesn't exist
    }
  }

  // Try loading from file
  const templatePath = path.join(process.cwd(), 'templates', 'pdf', `${templateName}.json`);
  if (fs.existsSync(templatePath)) {
    const template = JSON.parse(fs.readFileSync(templatePath, 'utf-8'));
    templateCache.set(templateName, template);
    return template;
  }

  return null;
}

/**
 * Render template to HTML
 * @param {Object} template - Template definition
 * @param {Object} data - Data for variable substitution
 * @returns {string} Rendered HTML
 */
export function renderTemplateToHTML(template, data) {
  const sections = template.sections || [];

  let html = readTemplate('extracted', 'html.tpl');

  // Render header
  if (template.header) {
    html += `
    <div class="header">
      <h1>${substituteVariables(template.header.title || '', data)}</h1>
      ${template.header.subtitle ? `<div class="subtitle">${substituteVariables(template.header.subtitle, data)}</div>` : ''}
    </div>
`;
  }

  // Render sections
  for (const section of sections) {
    html += renderSection(section, data);
  }

  // Render footer
  if (template.footer) {
    html += `
    <div class="footer">
      ${substituteVariables(template.footer.text || '', data)}
    </div>
`;
  }

  html += `
  </div>
</body>
</html>
`;

  return html;
}

/**
 * Render a single section
 * @param {Object} section - Section definition
 * @param {Object} data - Data for variables
 * @returns {string} HTML for section
 */
function renderSection(section, data) {
  let html = '<div class="section">';

  switch (section.type) {
  case 'heading':
    html += `<div class="section-heading">${substituteVariables(section.text || '', data)}</div>`;
    break;

  case 'text':
    html += `<div class="text-block">${substituteVariables(section.content || '', data)}</div>`;
    break;

  case 'field':
    html += `
        <div class="field-row">
          <div class="field-label">${section.label}:</div>
          <div class="field-value">${substituteVariables(section.value || '', data)}</div>
        </div>
      `;
    break;

  case 'fields':
    for (const field of section.fields || []) {
      html += `
          <div class="field-row">
            <div class="field-label">${field.label}:</div>
            <div class="field-value">${substituteVariables(field.value || '', data)}</div>
          </div>
        `;
    }
    break;

  case 'checkbox': {
    const isChecked = evaluateCondition(section.condition, data);
    html += `
        <div class="checkbox-row">
          <div class="checkbox ${isChecked ? 'checked' : ''}"></div>
          <div class="checkbox-label">${substituteVariables(section.label || '', data)}</div>
        </div>
      `;
    break;
  }

  case 'checkboxes':
    for (const checkbox of section.items || []) {
      const checked = evaluateCondition(checkbox.condition, data);
      html += `
          <div class="checkbox-row">
            <div class="checkbox ${checked ? 'checked' : ''}"></div>
            <div class="checkbox-label">${substituteVariables(checkbox.label || '', data)}</div>
          </div>
        `;
    }
    break;

  case 'table': {
    html += '<table>';
    if (section.headers) {
      html += '<thead><tr>';
      for (const header of section.headers) {
        html += `<th>${header}</th>`;
      }
      html += '</tr></thead>';
    }
    html += '<tbody>';
    const rows = getNestedValue(data, section.dataPath) || [];
    for (const row of rows) {
      html += '<tr>';
      for (const col of section.columns || []) {
        const value = typeof col === 'string'
          ? getNestedValue(row, col)
          : substituteVariables(col.template || '', { ...data, row });
        html += `<td>${value ?? ''}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    break;
  }

  case 'signature':
    html += `
        <div class="signature-area">
          <div class="signature-box">
            <div class="signature-line">${section.labels?.[0] || 'Signature'}</div>
          </div>
          <div class="signature-box">
            <div class="signature-line">${section.labels?.[1] || 'Date'}</div>
          </div>
        </div>
      `;
    break;

  case 'page-break':
    html += '</div><div class="page-break"></div><div class="page">';
    break;

  case 'html':
    html += substituteVariables(section.content || '', data);
    break;
  }

  html += '</div>';
  return html;
}

/**
 * Substitute {{variable}} placeholders in text
 * @param {string} text - Text with placeholders
 * @param {Object} data - Data object
 * @returns {string}
 */
function substituteVariables(text, data) {
  return text.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
    const value = getNestedValue(data, path.trim());

    if (value === undefined || value === null) {
      return '';
    }

    // Format dates
    if (value instanceof Date || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))) {
      return formatDate(new Date(value));
    }

    // Format currency
    if (path.includes('amount') || path.includes('price') || path.includes('total')) {
      return formatCurrency(value);
    }

    return String(value);
  });
}

/**
 * Get nested value from object
 */
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

/**
 * Evaluate condition for checkboxes
 */
function evaluateCondition(condition, data) {
  if (!condition) return false;

  if (typeof condition === 'string') {
    return !!getNestedValue(data, condition);
  }

  if (typeof condition === 'object') {
    const { field, eq, ne, exists } = condition;
    const value = getNestedValue(data, field);

    if (eq !== undefined) return value === eq;
    if (ne !== undefined) return value !== ne;
    if (exists !== undefined) return (value !== undefined) === exists;
  }

  return false;
}

/**
 * Format date for display
 */
function formatDate(date) {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

/**
 * Format currency for display
 */
function formatCurrency(value, currency = 'EUR') {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency
  }).format(value);
}

/**
 * Generate PDF from HTML using Puppeteer
 * @param {string} html - HTML content
 * @param {Object} options - PDF options
 * @returns {Promise<Buffer>} PDF buffer
 */
export async function generatePDFFromHTML(html, options = {}) {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: options.format || 'A4',
      margin: options.margin || {
        top: '20mm',
        right: '15mm',
        bottom: '20mm',
        left: '15mm'
      },
      printBackground: true,
      preferCSSPageSize: false
    });

    return pdfBuffer;

  } finally {
    await browser.close();
  }
}

/**
 * Clear template cache
 */
export function clearTemplateCache() {
  templateCache.clear();
}

export default {
  generatePDFFromTemplate,
  generatePDFFromHTML,
  renderTemplateToHTML,
  clearTemplateCache
};
