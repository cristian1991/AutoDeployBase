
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
