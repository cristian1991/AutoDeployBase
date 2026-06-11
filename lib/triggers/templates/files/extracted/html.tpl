
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Helvetica Neue', Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.5;
      color: #333;
      padding: 0;
    }
    .page {
      padding: 40px 50px;
      min-height: 100vh;
    }
    .header {
      text-align: center;
      margin-bottom: 30px;
      padding-bottom: 20px;
      border-bottom: 2px solid #2563eb;
    }
    .header h1 {
      font-size: 24pt;
      color: #1e40af;
      margin-bottom: 5px;
    }
    .header .subtitle {
      font-size: 12pt;
      color: #6b7280;
    }
    .section {
      margin-bottom: 25px;
    }
    .section-heading {
      font-size: 14pt;
      font-weight: bold;
      color: #1e40af;
      margin-bottom: 15px;
      padding-bottom: 5px;
      border-bottom: 1px solid #e5e7eb;
    }
    .field-row {
      display: flex;
      margin-bottom: 10px;
    }
    .field-label {
      font-weight: 600;
      width: 180px;
      color: #4b5563;
    }
    .field-value {
      flex: 1;
      border-bottom: 1px dotted #d1d5db;
      padding-bottom: 2px;
    }
    .text-block {
      margin-bottom: 15px;
      text-align: justify;
    }
    .checkbox-row {
      display: flex;
      align-items: flex-start;
      margin-bottom: 8px;
    }
    .checkbox {
      width: 14px;
      height: 14px;
      border: 1px solid #6b7280;
      margin-right: 10px;
      margin-top: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .checkbox.checked::after {
      content: '✓';
      font-size: 10pt;
      color: #2563eb;
    }
    .checkbox-label {
      flex: 1;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 15px;
    }
    th, td {
      border: 1px solid #d1d5db;
      padding: 8px 12px;
      text-align: left;
    }
    th {
      background-color: #f3f4f6;
      font-weight: 600;
      color: #374151;
    }
    .signature-area {
      margin-top: 50px;
      display: flex;
      justify-content: space-between;
    }
    .signature-box {
      width: 45%;
      text-align: center;
    }
    .signature-line {
      border-top: 1px solid #333;
      margin-top: 60px;
      padding-top: 5px;
    }
    .footer {
      position: fixed;
      bottom: 20px;
      left: 50px;
      right: 50px;
      text-align: center;
      font-size: 9pt;
      color: #9ca3af;
      border-top: 1px solid #e5e7eb;
      padding-top: 10px;
    }
    .page-break {
      page-break-before: always;
    }
  </style>
</head>
<body>
  <div class="page">
