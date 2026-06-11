/**
 * Local Integrations
 * Provides: UploadFile, SendEmail, CreateFileSignedUrl, UploadPrivateFile, etc.
 */

import nodemailer from 'nodemailer';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const PRIVATE_DIR = process.env.PRIVATE_DIR || './private-files';
const UPLOAD_DIR_RESOLVED = path.resolve(UPLOAD_DIR);
const PRIVATE_DIR_RESOLVED = path.resolve(PRIVATE_DIR);
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760'); // 10MB default

const SAFE_FILENAME_PATTERN = /^[A-Za-z0-9._-]{1,255}$/;

function extractSafePrivateFilename(fileUri) {
  if (typeof fileUri !== 'string' || !fileUri.startsWith('private://')) {
    return null;
  }
  const filename = fileUri.slice('private://'.length).trim();
  if (!SAFE_FILENAME_PATTERN.test(filename)) {
    return null;
  }
  return filename;
}

function resolvePathWithin(baseDirResolved, filename) {
  if (typeof filename !== 'string' || !SAFE_FILENAME_PATTERN.test(filename)) {
    return null;
  }
  const resolved = path.resolve(baseDirResolved, filename);
  if (!resolved.startsWith(baseDirResolved + path.sep)) {
    return null;
  }
  return resolved;
}

// Ensure upload directories exist
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}
if (!fs.existsSync(PRIVATE_DIR)) {
  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const isPrivate = req.body.isPrivate === 'true';
    cb(null, isPrivate ? PRIVATE_DIR : UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext).replace(/[^a-z0-9]/gi, '_');
    cb(null, `${name}_${uniqueSuffix}${ext}`);
  }
});

const uploadMiddleware = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    // Allow all file types for now, add restrictions if needed
    cb(null, true);
  }
});

// Export multer middleware for file uploads
export const UploadFile = uploadMiddleware;
export const UploadPrivateFile = uploadMiddleware;

/**
 * Create email transporter
 */
export function createEmailTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

/**
 * handleUploadFile - Handler for uploaded file
 */
export async function handleUploadFile(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const file_url = `/api/uploads/${req.file.filename}`;

    res.json({
      file_url,
      filename: req.file.filename,
      originalname: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * handleUploadPrivateFile - Handler for private uploaded file
 */
export async function handleUploadPrivateFile(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // For private files, we return a file URI (not a public URL)
    const file_uri = `private://${req.file.filename}`;

    res.json({
      file_uri,
      file_url: file_uri, // Some code expects file_url
      filename: req.file.filename,
      originalname: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype
    });
  } catch (error) {
    console.error('Error uploading private file:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Helper function to create signed URL (non-HTTP version)
 */
export function createSignedUrl(file_uri, expires_in = 3600) {
  const filename = extractSafePrivateFilename(file_uri);
  if (!filename) {
    throw new Error('Invalid private file URI');
  }
  const secret = process.env.SIGNED_URL_SECRET || 'change-this-secret';
  const expiry = parseInt(expires_in);

  const token = jwt.sign(
    { filename, exp: Math.floor(Date.now() / 1000) + expiry },
    secret
  );

  return {
    signed_url: `/api/downloads/${token}`,
    expires_in: expiry
  };
}

/**
 * CreateFileSignedUrl - Generate a temporary signed URL for a private file
 */
export async function CreateFileSignedUrl(req, res) {
  try {
    const { file_uri, expires_in } = req.body;

    if (!file_uri) {
      return res.status(400).json({ error: 'file_uri is required' });
    }

    // Extract filename from URI (e.g., "private://filename.pdf" -> "filename.pdf")
    const filename = extractSafePrivateFilename(file_uri);
    if (!filename) {
      return res.status(400).json({ error: 'Invalid file_uri' });
    }

    // Check if file exists
    const filePath = resolvePathWithin(PRIVATE_DIR_RESOLVED, filename);
    if (!filePath) {
      return res.status(400).json({ error: 'Invalid filename' });
    }
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Use helper to generate signed URL
    const expiry = expires_in || parseInt(process.env.SIGNED_URL_EXPIRY || '3600');
    const result = createSignedUrl(file_uri, expiry);

    res.json(result);
  } catch (error) {
    console.error('Error creating signed URL:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * SendEmail - Send an email via SMTP
 */
export async function SendEmail(req, res) {
  try {
    const { to, subject, html, text, attachments } = req.body;

    if (!to || !subject || (!html && !text)) {
      return res.status(400).json({
        error: 'Missing required fields: to, subject, and (html or text) are required'
      });
    }

    const transporter = createEmailTransporter();

    const mailOptions = {
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
      text,
      attachments: attachments || []
    };

    const info = await transporter.sendMail(mailOptions);

    res.json({
      success: true,
      messageId: info.messageId,
      response: info.response
    });
  } catch (error) {
    console.error('Error sending email:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Download signed file
 */
export async function downloadSignedFile(req, res) {
  try {
    const { token } = req.params;
    const secret = process.env.SIGNED_URL_SECRET || 'change-this-secret';

    // Verify token
    const decoded = jwt.verify(token, secret);
    const { filename } = decoded;

    if (!SAFE_FILENAME_PATTERN.test(filename)) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    const filePath = resolvePathWithin(PRIVATE_DIR_RESOLVED, filename);
    if (!filePath) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    if (!fs.existsSync(filePath)) {
      console.error('File not found at:', filePath);
      return res.status(404).json({ error: 'File not found' });
    }

    // Set Content-Type for PDFs and send file inline (browser will display if possible)
    if (filename.toLowerCase().endsWith('.pdf')) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline');
    }

    // Send the file (only for uploaded files - generated PDFs use direct streaming)
    res.sendFile(filePath);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Download link has expired' });
    }
    console.error('Error downloading file:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Serve public uploaded files
 */
export function serveUploadedFile(req, res) {
  const { filename } = req.params;
  const filePath = resolvePathWithin(UPLOAD_DIR_RESOLVED, filename);

  if (!filePath) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  res.sendFile(filePath);
}

/**
 * Delete a private file
 */
export function deletePrivateFile(file_uri) {
  try {
    const filename = extractSafePrivateFilename(file_uri);
    if (!filename) return false;

    const filePath = resolvePathWithin(PRIVATE_DIR_RESOLVED, filename);
    if (!filePath) return false;

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error deleting private file:', error);
    return false;
  }
}
