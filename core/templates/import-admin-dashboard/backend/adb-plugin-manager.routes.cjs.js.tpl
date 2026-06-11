const express = require('express');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const router = express.Router();
const jobs = new Map();

function getProjectRoot() {
  return process.cwd();
}

function run(command, args, cwd, onOutput) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, shell: process.platform === 'win32' });
    let output = '';

    child.stdout.on('data', (chunk) => {
      const text = String(chunk);
      output += text;
      if (onOutput) onOutput(text);
    });

    child.stderr.on('data', (chunk) => {
      const text = String(chunk);
      output += text;
      if (onOutput) onOutput(text);
    });

    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code || 1, output }));
  });
}

function updateJob(jobId, updates) {
  const current = jobs.get(jobId);
  if (!current) return;
  jobs.set(jobId, { ...current, ...updates, updatedAt: new Date().toISOString() });
}

function appendJobLogs(jobId, chunk) {
  const current = jobs.get(jobId);
  if (!current) return;

  const lines = String(chunk)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return;

  const logs = [...(current.logs || []), ...lines].slice(-80);
  updateJob(jobId, {
    output: (current.output || '') + chunk,
    logs
  });
}

router.get('/', (req, res) => {
  if (req.query.jobId) {
    const job = jobs.get(String(req.query.jobId));
    if (!job) return res.status(404).json({ error: 'Install job not found' });
    return res.json({ job });
  }

  const root = getProjectRoot();
  const candidates = [
    path.join(root, 'CodeNexusAPI', 'plugins'),
    path.join(root, 'plugins')
  ];
  const pluginDir = candidates.find((item) => fs.existsSync(item));
  if (!pluginDir) return res.json({ plugins: [] });

  const plugins = fs.readdirSync(pluginDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ slug: entry.name }));

  return res.json({ plugins });
});

router.post('/install', async (req, res) => {
  const slug = String(req.body?.slug || '').trim();
  if (!slug) return res.status(400).json({ error: 'Plugin slug is required' });

  const projectRoot = getProjectRoot();
  const cliPath = process.env.AUTODEPLOYBASE_CLI_PATH;
  const jobId = Date.now() + '-' + Math.random().toString(16).slice(2, 8);

  jobs.set(jobId, {
    jobId,
    slug,
    status: 'queued',
    progress: 5,
    output: '',
    logs: [],
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });

  (async () => {
    try {
      updateJob(jobId, { status: 'syncing', progress: 20 });
      if (cliPath) {
        await run('node', [cliPath, 'plugins', 'sync'], projectRoot, (text) => appendJobLogs(jobId, text)).catch(() => null);
      } else {
        await run('npx', ['autodeploybase', 'plugins', 'sync'], projectRoot, (text) => appendJobLogs(jobId, text)).catch(() => null);
      }

      updateJob(jobId, { status: 'installing', progress: 60 });
      const result = cliPath
        ? await run('node', [cliPath, 'plugins', 'install', projectRoot, '--plugins', slug, '--force'], projectRoot, (text) => appendJobLogs(jobId, text))
        : await run('npx', ['autodeploybase', 'plugins', 'install', projectRoot, '--plugins', slug, '--force'], projectRoot, (text) => appendJobLogs(jobId, text));

      if (result.code !== 0) {
        throw new Error(result.output || 'Install command failed');
      }

      updateJob(jobId, { status: 'success', progress: 100 });
    } catch (error) {
      updateJob(jobId, { status: 'failed', progress: 100, error: error.message });
    }
  })();

  return res.status(202).json({ success: true, slug, jobId });
});

module.exports = router;
