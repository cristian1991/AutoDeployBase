/**
 * PDF Renderer - Converts JSON templates to styled HTML and generates PDFs
 * Uses Puppeteer for high-quality PDF generation with full CSS support
 */

import puppeteer from 'puppeteer';

/**
 * Render a PDF template to HTML
 * @param {Object} template - The PDF template data
 * @param {Object} data - The data to merge into the template
 * @returns {string} HTML string
 */
export function renderTemplateToHTML(template, data) {
  const { header, sections, payment_info, privacy_section } = template.template_data || {};

  // Helper to format dates as dd/mm/yyyy
  const formatDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (isNaN(date.getTime())) return value;
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Helper to check if value looks like a date
  const isDateValue = (value) => {
    if (!value) return false;
    // Check if it's a Date object
    if (value instanceof Date) return true;
    // Check if it's a string that looks like a date
    if (typeof value === 'string') {
      // Match ISO date strings or date-like patterns
      return /^\d{4}-\d{2}-\d{2}/.test(value);
    }
    return false;
  };

  // Helper to replace template variables like {{user.name}}
  const replaceVars = (text, data) => {
    if (!text) return '';
    return text.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const value = path.split('.').reduce((obj, key) => obj?.[key], data);
      if (value === undefined) return match;
      // Auto-format dates
      if (isDateValue(value)) return formatDate(value);
      return value;
    });
  };

  // Helper to get prefill value
  const getPrefillValue = (prefill, data) => {
    if (!prefill || prefill === 'none') return '';

    // Special handling for session dates - show date range
    if (prefill === 'session.start_date' && data.session) {
      const startDate = data.session.start_date;
      const endDate = data.session.end_date;

      if (startDate && endDate) {
        return `${formatDate(startDate)} - ${formatDate(endDate)}`;
      } else if (startDate) {
        return formatDate(startDate);
      }
      return '';
    }

    const value = prefill.split('.').reduce((obj, key) => obj?.[key], data);
    if (!value) return '';
    // Auto-format dates
    if (isDateValue(value)) return formatDate(value);
    return value;
  };

  let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Arial', 'Helvetica', sans-serif;
      font-size: 11pt;
      line-height: 1.4;
      color: #000;
      padding: 30px 40px;
      background: white;
    }

    .header {
      text-align: center;
      margin-bottom: 40px;
    }

    .header img {
      max-height: 480px;
      margin-bottom: 40px;
    }

    .header h1 {
      font-size: 48pt;
      font-weight: bold;
      color: white;
      background: black;
      padding: 20px 30px;
      margin: 0 -40px 40px -40px;
      letter-spacing: 3px;
      white-space: nowrap;
    }

    .header .subtitle {
      font-size: 32pt;
      color: #666;
      font-weight: normal;
      margin: 30px 0 50px 0;
      letter-spacing: 1px;
      font-family: Georgia, serif;
      line-height: 1.3;
    }

    .header .course-location {
      font-size: 14pt;
      font-weight: bold;
      color: #000;
      margin-top: 30px;
      line-height: 1.8;
    }

    .section {
      margin: 25px 0;
      page-break-inside: avoid;
    }

    .section-heading {
      font-size: 28pt;
      font-weight: bold;
      color: white;
      background: black;
      padding: 12px 20px;
      margin: 40px -40px 25px -40px;
      letter-spacing: 2px;
    }

    .section-text {
      margin: 10px 0;
      white-space: pre-line;
    }

    .field-group {
      margin: 18px 0 18px 20px;
      display: flex;
      align-items: baseline;
    }

    .field-group-block {
      margin: 18px 0 18px 20px;
    }

    .field-label {
      font-weight: normal;
      font-size: 11pt;
      color: #000;
      margin-right: 10px;
    }

    .field-label::before {
      content: "• ";
      margin-right: 8px;
    }

    .field-label .required {
      color: #dc2626;
      margin-left: 4px;
    }

    .field-label-block {
      font-weight: normal;
      font-size: 11pt;
      color: #000;
      margin-bottom: 8px;
    }

    .field-label-block::before {
      content: "• ";
      margin-right: 8px;
    }

    .field-value {
      border-bottom: 1px solid #000;
      padding: 2px 8px;
      min-width: 300px;
      flex: 1;
      font-size: 11pt;
    }

    .field-value-block {
      border-bottom: 1px solid #000;
      padding: 2px 8px;
      width: 100%;
      font-size: 11pt;
      margin-left: 20px;
    }

    .field-placeholder {
      color: #999;
      font-style: italic;
    }

    .checkbox-group {
      display: flex;
      align-items: flex-start;
      margin: 12px 0;
    }

    .checkbox {
      width: 18px;
      height: 18px;
      border: 2px solid #64748b;
      border-radius: 3px;
      margin-right: 10px;
      flex-shrink: 0;
      margin-top: 3px;
    }

    .checkbox-inline {
      display: inline-block;
      font-size: 14pt;
      margin: 0 10px 0 5px;
    }

    .checkbox-spacer {
      margin: 0 20px;
    }

    .instructions {
      background: #eff6ff;
      border-left: 4px solid #3b82f6;
      padding: 15px;
      margin: 20px 0;
      border-radius: 4px;
    }

    .instructions p {
      font-size: 11pt;
      color: #1e40af;
      font-style: italic;
    }

    .payment-info {
      page-break-before: always;
      margin: 40px 0;
    }

    .payment-info h3 {
      font-size: 28pt;
      font-weight: bold;
      color: white;
      background: black;
      padding: 12px 20px;
      margin: 0 -40px 25px -40px;
      letter-spacing: 2px;
    }

    .payment-course-info {
      margin-bottom: 30px;
    }

    .payment-row {
      margin: 10px 0;
      font-size: 11pt;
      line-height: 1.8;
    }

    .payment-label {
      font-weight: bold;
      color: #000;
    }

    .payment-value {
      color: #000;
      font-weight: normal;
    }

    .payment-instruction {
      margin-top: 30px;
      text-align: left;
    }

    .payment-instruction p {
      margin: 15px 0;
    }

    .payment-amount {
      margin-top: 20px;
      padding-top: 20px;
      border-top: 2px solid #000;
      font-size: 14pt;
      font-weight: bold;
    }

    .privacy-section {
      page-break-before: always;
      margin-top: 40px;
    }

    .privacy-section h3 {
      font-size: 28pt;
      font-weight: bold;
      color: white;
      background: black;
      padding: 12px 20px;
      margin: 0 -40px 20px -40px;
      letter-spacing: 2px;
    }

    .privacy-content {
      margin-bottom: 15px;
      line-height: 1.4;
      color: #000;
    }

    .privacy-content p {
      margin: 8px 0;
    }

    .privacy-content h1 {
      font-size: 13pt;
      font-weight: bold;
      color: #000;
      background: none;
      padding: 0;
      margin: 16px 0 8px 0;
    }

    .privacy-content h2 {
      font-size: 12pt;
      font-weight: bold;
      color: #000;
      background: none;
      padding: 0;
      margin: 14px 0 6px 0;
    }

    .privacy-content h3 {
      font-size: 11pt;
      font-weight: bold;
      color: #000;
      background: none;
      padding: 0;
      margin: 12px 0 6px 0;
    }

    .privacy-content strong {
      font-weight: bold;
    }

    .privacy-content em {
      font-style: italic;
    }

    .privacy-content ul,
    .privacy-content ol {
      margin: 8px 0;
      padding-left: 20px;
    }

    .privacy-content li {
      margin: 4px 0;
    }

    .privacy-contact {
      font-weight: normal;
      color: #000;
      margin-top: 12px;
      line-height: 1.3;
    }

    @media print {
      body {
        padding: 20px;
      }
    }
  </style>
</head>
<body>
`;

  // PAGE 1: Header with logo, title, course info
  if (header) {
    html += '<div class="header">';

    if (header.logo_url) {
      html += `<img src="${header.logo_url}" alt="Logo" />`;
    }

    if (header.title) {
      html += `<h1>${replaceVars(header.title, data)}</h1>`;
    }

    // Course title or Package deal name
    if (data.package && data.package.name) {
      // For package deals, show the package name
      html += `<div class="subtitle">${data.package.name}</div>`;
    } else if (data.course && (data.course.title || data.course.name)) {
      html += `<div class="subtitle">${data.course.title || data.course.name}</div>`;
    } else if (header.subtitle) {
      html += `<div class="subtitle">${replaceVars(header.subtitle, data)}</div>`;
    }

    // Add course/session location and address
    // For package deals with multiple sessions, show all unique locations
    if (data.package && data.packageSessions && data.packageSessions.length > 0) {
      // Collect all unique locations and addresses from package sessions
      const locations = new Set();
      const addresses = new Set();

      data.packageSessions.forEach(session => {
        if (session.location) locations.add(session.location);
        if (session.address) addresses.add(session.address);
      });

      if (locations.size > 0 || addresses.size > 0) {
        html += '<div class="course-location">';
        html += '<strong>SEDE CORSO:</strong><br>';

        if (locations.size === 1 && addresses.size === 1) {
          // Single location for all sessions
          html += `${Array.from(locations)[0].toUpperCase()}`;
          if (addresses.size > 0) {
            html += ', ';
            html += `${Array.from(addresses)[0].toUpperCase()}`;
          }
        } else {
          // Multiple locations - list them
          const locationList = [];
          data.packageSessions.forEach((session, _idx) => {
            const loc = session.location || '';
            const addr = session.address || '';
            if (loc || addr) {
              locationList.push(`${loc}${addr ? ', ' + addr : ''}`);
            }
          });
          html += [...new Set(locationList)].map(l => l.toUpperCase()).join('<br>');
        }

        html += '</div>';
      }
    } else {
      // Single course/session
      const location = data.session?.location || data.course?.location;
      const address = data.session?.address || data.course?.address;

      if (location || address) {
        html += '<div class="course-location">';
        html += '<strong>SEDE CORSO:</strong><br>';
        if (location) {
          html += `${location.toUpperCase()}`;
        }
        if (address) {
          if (location) html += ', ';
          html += `${address.toUpperCase()}`;
        }
        html += '</div>';
      }
    }

    html += '</div>';
  }

  // PAGE 2: Payment Information (comes BEFORE registration fields)
  if (payment_info && payment_info.show) {
    html += '<div class="payment-info">';
    html += '<h3>REGOLE PAGAMENTO</h3>';

    // Course/package name and date info
    html += '<div class="payment-course-info">';
    html += '<div class="payment-row">';
    html += '<span class="payment-label">INTESTATARIO: L.A.F.Y. SRL</span>';
    html += '</div>';
    html += '<div class="payment-row">';

    // Determine the causale based on whether it's a package or single course
    let causale = 'CORSO RESTAURI DIRETTI ED INDIRETTI';
    if (data.package && data.package.name) {
      causale = data.package.name.toUpperCase();
    } else if (data.course && (data.course.title || data.course.name)) {
      causale = (data.course.title || data.course.name).toUpperCase();
    }

    html += `<span class="payment-label">CAUSALE: ${causale}</span>`;
    html += '</div>';

    // For packages, list included courses; for single course, show the course name
    if (data.package && data.packageSessions && data.packageSessions.length > 0) {
      html += '<div class="payment-row">';
      html += '<span class="payment-label">CORSI INCLUSI:</span>';
      html += '</div>';
      data.packageSessions.forEach((session, _idx) => {
        if (session.courseTitle) {
          html += '<div class="payment-row" style="margin-left: 20px;">';
          html += `<span class="payment-value">• ${session.courseTitle}</span>`;
          html += '</div>';
        }
      });
    } else {
      html += '<div class="payment-row">';
      html += '<span class="payment-label">SETTORE ANTERIORE E POSTERIORE</span>';
      if (data.session && (data.session.start_date || data.session.end_date)) {
        html += ' <span class="payment-value">(indicare la data del corso)</span>';
      }
      html += '</div>';
    }

    html += '</div>';

    html += '<div class="payment-row" style="margin-top: 30px;">';
    html += '<span class="payment-label">BANCA BCC (CREDITO COOPERATIVO BENE VAGIENNA)</span>';
    html += '</div>';

    if (payment_info.iban) {
      html += '<div class="payment-row">';
      html += '<span class="payment-label">IBAN:</span>';
      html += ` <span class="payment-value">${payment_info.iban}</span>`;
      html += '</div>';
    }

    // Bonifico instruction from screenshot
    // Calculate deposit amount priority: package > session > siteSettings > default
    let depositAmount = 1000;
    if (data.package && data.package.minimum_deposit) {
      depositAmount = parseFloat(data.package.minimum_deposit);
    } else if (data.session && data.session.minimum_deposit) {
      depositAmount = parseFloat(data.session.minimum_deposit);
    } else if (data.siteSettings && data.siteSettings.default_minimum_deposit) {
      depositAmount = parseFloat(data.siteSettings.default_minimum_deposit);
    }

    html += '<div class="payment-instruction">';
    html += `<p style="margin: 25px 0; font-size: 11pt; line-height: 1.6;">ESEGUIRE UN BONIFICO DI ACCONTO DI EURO ${depositAmount}</p>`;

    // Use custom instructions from template if available
    if (template.template_data.payment_info.instructions) {
      const instructions = template.template_data.payment_info.instructions;
      // Split by double newlines to preserve paragraph breaks
      const paragraphs = instructions.split('\n\n');
      paragraphs.forEach((paragraph, index) => {
        // First paragraph is bold, last paragraph is italic small text, rest are regular
        let style;
        if (index === 0) {
          style = 'margin: 15px 0; font-size: 11pt; line-height: 1.6; font-weight: bold;';
        } else if (index === paragraphs.length - 1 && paragraph.includes('*')) {
          // Last paragraph with asterisk is the disclaimer (small italic)
          style = 'margin: 25px 0 15px 0; font-size: 9pt; line-height: 1.4; font-style: italic;';
        } else {
          style = 'margin: 15px 0; font-size: 10pt; line-height: 1.6;';
        }
        // Replace single newlines with <br> tags within paragraphs
        const formattedParagraph = paragraph.replace(/\n/g, '<br>');
        html += `<p style="${style}">${formattedParagraph}</p>`;
      });
    } else {
      // Fallback to default instructions for backwards compatibility
      html += '<p style="margin: 15px 0; font-size: 11pt; line-height: 1.6; font-weight: bold;">SPEDIRE IL FORMAT COMPILATO DELLA PAGINA SEGUENTE E IL PDF DELL\'AVVENUTO PAGAMENTO ALL\'INDIRIZZO MAIL: amministrazione@odontonext.it</p>';
      html += '<p style="margin: 15px 0; font-size: 10pt; line-height: 1.6;">A QUESTO PUNTO L\'ISCRIZIONE SARA\' CONCLUSA E NEL GIRO DI POCHI GIORNI VI VERRA\' INVIATA LA FATTURA DELL\'ACCONTO E VERRETE ISCRITTI ALLA CHAT WHATSAPP (CREATA UN MESE PRIMA DELL\'INIZIO DEL CORSO).</p>';
      html += '<p style="margin: 15px 0; font-size: 10pt; line-height: 1.6;">ENTRO 30 GIORNI DALL\'INIZIO DEL CORSO LA SEGRETERIA VI CONTATTERA\' PER IL SALDO DEL PAGAMENTO (CHE DOVRA\' ESSERE EFFETTUATO ENTRO E NON OLTRE UNA SETTIMANA LAVORATIVA)*</p>';
      html += '<p style="margin: 15px 0; font-size: 10pt; line-height: 1.6;">A PAGAMENTO ESEGUITO MANDARE SEMPRE UNA COPIA DEL PDF DELL\'AVVENUTO PAGAMENTO ALLO STESSO INDIRIZZO MAIL.</p>';
      html += '<p style="margin: 25px 0 15px 0; font-size: 9pt; line-height: 1.4; font-style: italic;">*In caso di mancato pagamento della rata di saldo entro la scadenza prevista, l\'organizzazione invierà comunicazione scritta di sollecito. Qualora il pagamento non venga regolarizzato entro 14 giorni dal ricevimento della comunicazione, l\'organizzazione si riserva il diritto di considerare esigibile l\'intero importo del corso, che verrà regolarmente fatturato, indipendentemente dalla partecipazione alle lezioni.</p>';
    }
    html += '</div>';

    html += '</div>';
  }

  // PAGE 3: Registration Fields (Sections)
  if (sections && sections.length > 0) {
    html += '<div class="content" style="page-break-before: always;">';

    sections.forEach(section => {
      html += '<div class="section">';

      if (section.type === 'heading') {
        html += `<h2 class="section-heading">${replaceVars(section.label || section.content, data)}</h2>`;
      }

      else if (section.type === 'text') {
        html += `<div class="section-text">${replaceVars(section.content || section.label, data)}</div>`;
      }

      else if (section.type === 'field') {
        const isAllergyField = section.label && section.label.toUpperCase().includes('ALLERGIE');
        const isUserTypeField = section.prefill === 'user.user_type';
        const isCourseField = section.prefill && section.prefill.startsWith('course.');
        const isSessionField = section.prefill && section.prefill.startsWith('session.');
        const isPackageDeal = data.package && (data.courses || data.sessions || data.packageSessions);

        // For package deals with session date fields, show course name + date together
        if (isPackageDeal && section.prefill === 'session.start_date') {
          const sessions = data.sessions || data.packageSessions || [];
          if (sessions.length > 0) {
            sessions.forEach((session, _idx) => {
              const sessionData = { ...data, session };
              const prefillValue = getPrefillValue(section.prefill, sessionData);

              // Show course name
              if (session.courseTitle) {
                html += '<div class="field-group">';
                html += '<label class="field-label">NOME CORSO:</label>';
                html += `<div class="field-value">${session.courseTitle}</div>`;
                html += '</div>';
              }

              // Show date range
              html += '<div class="field-group">';
              html += '<label class="field-label">';
              html += replaceVars(section.label, sessionData);
              if (section.required) {
                html += '<span class="required">*</span>';
              }
              html += '</label>';
              html += '<div class="field-value">';
              if (prefillValue) {
                html += prefillValue;
              } else if (section.placeholder) {
                html += `<span class="field-placeholder">${section.placeholder}</span>`;
              }
              html += '</div>';
              html += '</div>';
            });
          }
        } else if (isPackageDeal && (isCourseField || (isSessionField && section.prefill !== 'session.start_date'))) {
          // For course.title fields or other session fields (not start_date), skip them
          // The course name is already shown with the date field above
        } else {
          // Normal single field rendering
          const prefillValue = getPrefillValue(section.prefill, data);

          if (isUserTypeField) {
            // Special handling for user_type field - show as checkboxes (checked based on user data)
            const userType = prefillValue || '';
            const isCompany = userType === 'company';
            const isPrivate = userType === 'private' || userType === 'individual';

            html += '<div class="field-group">';
            html += '<label class="field-label">SOCIETÀ</label>';
            html += '<div class="checkbox-inline">';
            html += isCompany ? '☑' : '☐';
            html += '</div>';
            html += '<span class="checkbox-spacer"></span>';
            html += '<label class="field-label">LIBERO PROFESSIONISTA</label>';
            html += '<div class="checkbox-inline">';
            html += isPrivate ? '☑' : '☐';
            html += '</div>';
            html += '</div>';
          } else if (isAllergyField) {
            // Block layout for allergy field (label on top, value below)
            html += '<div class="field-group-block">';
            html += '<div class="field-label-block">';
            html += replaceVars(section.label, data);
            if (section.required) {
              html += '<span class="required">*</span>';
            }
            html += '</div>';
            html += '<div class="field-value-block">';
            if (prefillValue) {
              html += prefillValue;
            } else if (section.placeholder) {
              html += `<span class="field-placeholder">${section.placeholder}</span>`;
            }
            html += '</div>';
            html += '</div>';
          } else {
            // Inline layout for normal fields (label and value on same line)
            html += '<div class="field-group">';
            html += '<label class="field-label">';
            html += replaceVars(section.label, data);
            if (section.required) {
              html += '<span class="required">*</span>';
            }
            html += '</label>';
            html += '<div class="field-value">';
            if (prefillValue) {
              html += prefillValue;
            } else if (section.placeholder) {
              html += `<span class="field-placeholder">${section.placeholder}</span>`;
            }
            html += '</div>';
            html += '</div>';
          }
        }
      }

      else if (section.type === 'checkbox') {
        html += '<div class="checkbox-group">';
        html += '<div class="checkbox"></div>';
        html += `<span>${replaceVars(section.label || section.content, data)}</span>`;
        html += '</div>';
      }

      else if (section.type === 'instructions') {
        html += '<div class="instructions">';
        html += `<p>${replaceVars(section.content || section.label, data)}</p>`;
        html += '</div>';
      }

      html += '</div>';
    });

    html += '</div>';
  }

  // Privacy Section
  if (privacy_section && (privacy_section.privacy_text || privacy_section.contact_info)) {
    html += '<div class="privacy-section">';
    html += '<h3>INFORMATIVA PRIVACY</h3>';

    if (privacy_section.privacy_text) {
      // Render privacy text as-is (will be HTML from WYSIWYG editor)
      html += `<div class="privacy-content">${privacy_section.privacy_text}</div>`;
    }

    if (privacy_section.contact_info) {
      html += `<div class="privacy-contact">${privacy_section.contact_info}</div>`;
    }

    html += '</div>';
  }

  html += '</body></html>';

  return html;
}

/**
 * Generate PDF from HTML using Puppeteer
 * @param {string} html - HTML string
 * @param {Object} options - PDF generation options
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
 * Generate PDF from template and data
 * @param {Object} template - PDF template
 * @param {Object} data - Data to merge
 * @param {Object} options - PDF options
 * @returns {Promise<Buffer>} PDF buffer
 */
export async function generatePDF(template, data, options = {}) {
  const html = renderTemplateToHTML(template, data);
  return await generatePDFFromHTML(html, options);
}
