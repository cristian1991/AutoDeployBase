import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { spawn } from 'child_process';

type InstallStatus = 'queued' | 'syncing' | 'installing' | 'finalizing' | 'success' | 'failed';

interface InstallJob {
  jobId: string;
  slug: string;
  status: InstallStatus;
  progress: number;
  output: string;
  logs: string[];
  error?: string;
  startedAt: string;
  updatedAt: string;
}

const jobStore: Map<string, InstallJob> = globalThis.__adbMarketplaceInstallJobs || new Map();
if (!globalThis.__adbMarketplaceInstallJobs) {
  globalThis.__adbMarketplaceInstallJobs = jobStore;
}

declare global {
  // eslint-disable-next-line no-var
  var __adbMarketplaceInstallJobs: Map<string, InstallJob> | undefined;
}

function getCliInvocation() {
  const explicitPath = process.env.AUTODEPLOYBASE_CLI_PATH;
  if (explicitPath) {
    return {
      command: 'node',
      baseArgs: [explicitPath]
    };
  }

  if (process.env.AUTODEPLOYBASE_CLI_BUNX !== '0') {
    return {
      command: 'bunx',
      baseArgs: ['autodeploybase']
    };
  }

  return {
    command: 'npx',
    baseArgs: ['autodeploybase']
  };
}

function updateJob(jobId: string, updates: Partial<InstallJob>) {
  const current = jobStore.get(jobId);
  if (!current) {
    return;
  }

  jobStore.set(jobId, {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString()
  });
}

function appendJobLogs(jobId: string, chunk: string) {
  const current = jobStore.get(jobId);
  if (!current) {
    return;
  }

  const lines = chunk
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return;
  }

  const nextLogs = [...current.logs, ...lines].slice(-80);
  updateJob(jobId, {
    output: `${current.output}${chunk}`,
    logs: nextLogs
  });
}

function runCommand(command: string, args: string[], cwd: string, onOutput?: (text: string) => void) {
  return new Promise<{ code: number; output: string }>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32'
    });

    let output = '';

    child.stdout.on('data', (chunk) => {
      const text = String(chunk);
      output += text;
      onOutput?.(text);
    });

    child.stderr.on('data', (chunk) => {
      const text = String(chunk);
      output += text;
      onOutput?.(text);
    });

    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code ?? 1, output });
    });
  });
}

async function processInstallJob(jobId: string, slug: string, cwd: string) {
  const cli = getCliInvocation();
  try {
    updateJob(jobId, { status: 'syncing', progress: 20 });
    await runCommand(cli.command, [...cli.baseArgs, 'plugins', 'sync'], cwd, (text) => {
      appendJobLogs(jobId, text);
    }).catch(() => null);

    updateJob(jobId, { status: 'installing', progress: 60 });
    const installResult = await runCommand(
      cli.command,
      [...cli.baseArgs, 'plugins', 'install', cwd, '--plugins', slug, '--force'],
      cwd,
      (text) => {
        appendJobLogs(jobId, text);
      }
    );

    if (installResult.code !== 0) {
      throw new Error(installResult.output || `Install command exited with ${installResult.code}`);
    }

    updateJob(jobId, { status: 'finalizing', progress: 90 });
    updateJob(jobId, { status: 'success', progress: 100 });
  } catch (error: any) {
    updateJob(jobId, {
      status: 'failed',
      progress: 100,
      error: error.message || 'Install failed'
    });
  }
}

export async function GET(request: NextRequest) {
  const session = await getServerSession();

  if (!session?.user || !['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const jobId = request.nextUrl.searchParams.get('jobId');
  if (!jobId) {
    return NextResponse.json({ error: 'jobId is required' }, { status: 400 });
  }

  const job = jobStore.get(jobId);
  if (!job) {
    return NextResponse.json({ error: 'Install job not found' }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession();

    if (!session?.user || !['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const slug = String(body?.slug || '').trim();

    if (!slug) {
      return NextResponse.json({ error: 'Plugin slug is required' }, { status: 400 });
    }

    const cwd = process.cwd();
    const jobId = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

    jobStore.set(jobId, {
      jobId,
      slug,
      status: 'queued',
      progress: 5,
      output: '',
      logs: [],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    processInstallJob(jobId, slug, cwd);

    return NextResponse.json({
      success: true,
      slug,
      jobId
    }, { status: 202 });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        message: 'Plugin install failed. Ensure AutoDeployBase CLI is available and license entitlements are configured.'
      },
      { status: 500 }
    );
  }
}
