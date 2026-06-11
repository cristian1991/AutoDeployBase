/**
 * Server Detection & Virtual Host Generation
 *
 * Detects running web servers and generates appropriate configuration
 * for virtual hosts, reverse proxies, and other linking methods.
 */

import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { exec } from 'child_process';
import { promisify } from 'util';
import { assertSupportedPlatform, isDeprecatedWindowsOverrideEnabled } from '../runtime/platform-support.js';

const execAsync = promisify(exec);

/**
 * Detected server information
 */
export const SERVER_TYPES = {
  NGINX: 'nginx',
  APACHE: 'apache',
  CADDY: 'caddy',
  TRAEFIK: 'traefik',
  NONE: 'none'
};

/**
 * Common configuration paths by platform and server
 */
const CONFIG_PATHS = {
  linux: {
    nginx: ['/etc/nginx', '/usr/local/nginx/conf'],
    apache: ['/etc/apache2', '/etc/httpd'],
    caddy: ['/etc/caddy', '~/.config/caddy']
  },
  darwin: { // macOS
    nginx: ['/usr/local/etc/nginx', '/opt/homebrew/etc/nginx'],
    apache: ['/usr/local/etc/httpd', '/opt/homebrew/etc/httpd'],
    caddy: ['/usr/local/etc/caddy', '~/.config/caddy']
  }
};

/**
 * Detect running web servers on the system
 * @returns {Promise<Object>} Detection results
 */
export async function detectServers() {
  if (process.platform === 'win32' && !isDeprecatedWindowsOverrideEnabled()) {
    assertSupportedPlatform('server-detection');
  }

  const results = {
    detected: [],
    primary: null,
    configPaths: {},
    platform: process.platform
  };

  const checks = [
    checkNginx(),
    checkApache(),
    checkCaddy(),
    checkTraefik()
  ];

  const serverResults = await Promise.allSettled(checks);

  for (const result of serverResults) {
    if (result.status === 'fulfilled' && result.value.running) {
      results.detected.push(result.value);
      results.configPaths[result.value.type] = result.value.configPath;

      if (!results.primary) {
        results.primary = result.value;
      }
    }
  }

  return results;
}

/**
 * Check if Nginx is running
 */
async function checkNginx() {
  const result = {
    type: SERVER_TYPES.NGINX,
    running: false,
    version: null,
    configPath: null
  };

  try {
    // Check if nginx process is running
    const { stdout } = await execAsync('pgrep -x nginx || pgrep -f "nginx: master"');

    if (stdout.includes('nginx')) {
      result.running = true;
    }

    // Get version
    try {
      const { stdout: version } = await execAsync('nginx -v 2>&1');
      const match = version.match(/nginx\/(\d+\.\d+\.\d+)/);
      if (match) result.version = match[1];
    } catch (e) {
      // Version check failed, nginx might still be running
    }

    // Find config path
    result.configPath = await findConfigPath('nginx');

  } catch (e) {
    // Nginx not found
  }

  return result;
}

/**
 * Check if Apache is running
 */
async function checkApache() {
  const result = {
    type: SERVER_TYPES.APACHE,
    running: false,
    version: null,
    configPath: null
  };

  try {
    const { stdout } = await execAsync('pgrep -f "apache2|httpd"');

    if (stdout.trim()) {
      result.running = true;
    }

    // Get version
    try {
      const { stdout: version } = await execAsync('apache2 -v || httpd -v 2>&1');
      const match = version.match(/Apache\/(\d+\.\d+\.\d+)/);
      if (match) result.version = match[1];
    } catch (e) {
      // Version check failed
    }

    result.configPath = await findConfigPath('apache');

  } catch (e) {
    // Apache not found
  }

  return result;
}

/**
 * Check if Caddy is running
 */
async function checkCaddy() {
  const result = {
    type: SERVER_TYPES.CADDY,
    running: false,
    version: null,
    configPath: null
  };

  try {
    const { stdout } = await execAsync('pgrep -x caddy');

    if (stdout.includes('caddy')) {
      result.running = true;
    }

    try {
      const { stdout: version } = await execAsync('caddy version 2>&1');
      const match = version.match(/v(\d+\.\d+\.\d+)/);
      if (match) result.version = match[1];
    } catch (e) {
      // Version check failed
    }

    result.configPath = await findConfigPath('caddy');

  } catch (e) {
    // Caddy not found
  }

  return result;
}

/**
 * Check if Traefik is running (usually in Docker)
 */
async function checkTraefik() {
  const result = {
    type: SERVER_TYPES.TRAEFIK,
    running: false,
    version: null,
    configPath: null
  };

  try {
    // Check for Docker container
    const { stdout } = await execAsync('docker ps --format "{{.Names}}" 2>/dev/null | grep -i traefik');

    if (stdout.includes('traefik')) {
      result.running = true;
      result.configPath = 'docker'; // Configuration is in Docker
    }
  } catch (e) {
    // Traefik not found
  }

  return result;
}

/**
 * Find configuration path for a server
 */
async function findConfigPath(serverType) {
  const platform = process.platform;
  const paths = CONFIG_PATHS[platform]?.[serverType] || [];

  for (const configPath of paths) {
    const expandedPath = configPath.replace('~', process.env.HOME || process.env.USERPROFILE);
    if (fs.existsSync(expandedPath)) {
      return expandedPath;
    }
  }

  return null;
}

/**
 * Generate virtual host configuration
 * @param {Object} options Configuration options
 * @returns {Object} Generated configurations
 */
export function generateVirtualHost(options) {
  const {
    serverType,
    _domain,
    _projectName,
    _port = 3000,
    _ssl = false,
    _sslCert = null,
    _sslKey = null,
    _rootPath = null
  } = options;

  const generators = {
    [SERVER_TYPES.NGINX]: generateNginxConfig,
    [SERVER_TYPES.APACHE]: generateApacheConfig,
    [SERVER_TYPES.CADDY]: generateCaddyConfig,
    [SERVER_TYPES.TRAEFIK]: generateTraefikConfig
  };

  const generator = generators[serverType];
  if (!generator) {
    throw new Error(`Unsupported server type: ${serverType}`);
  }

  return generator(options);
}

/**
 * Generate Nginx virtual host configuration
 */
function generateNginxConfig({ domain, projectName, port, ssl, sslCert, sslKey }) {
  const upstream = `${projectName}_upstream`;

  let config = readTemplate('extracted', 'config.tpl').replaceAll('${projectName}', String(projectName)).replaceAll('${domain}', String(domain)).replaceAll('${upstream}', String(upstream)).replaceAll('${port}', String(port));

  if (ssl) {
    config += `# Redirect HTTP to HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name ${domain};
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${domain};

    ssl_certificate ${sslCert || `/etc/letsencrypt/live/${domain}/fullchain.pem`};
    ssl_certificate_key ${sslKey || `/etc/letsencrypt/live/${domain}/privkey.pem`};

    # SSL settings
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;

`;
  } else {
    config += `server {
    listen 80;
    listen [::]:80;
    server_name ${domain};

`;
  }

  config += `    # Logging
    access_log /var/log/nginx/${projectName}.access.log;
    error_log /var/log/nginx/${projectName}.error.log;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;

    # Proxy settings
    location / {
        proxy_pass http://${upstream};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 86400;
    }

    # Static files caching
    location /_next/static {
        proxy_pass http://${upstream};
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Health check endpoint
    location /health {
        proxy_pass http://${upstream};
        access_log off;
    }
}
`;

  return {
    filename: `${domain}.conf`,
    content: config,
    instructions: `
# Installation instructions for Nginx:
1. Save this file to /etc/nginx/sites-available/${domain}
2. Create symlink: ln -s /etc/nginx/sites-available/${domain} /etc/nginx/sites-enabled/
3. Test configuration: nginx -t
4. Reload Nginx: systemctl reload nginx
${ssl ? `5. Obtain SSL certificate: certbot --nginx -d ${domain}` : ''}
`
  };
}

/**
 * Generate Apache virtual host configuration
 */
function generateApacheConfig({ domain, projectName, port, ssl, sslCert, sslKey }) {
  let config = readTemplate('extracted', 'config-2.tpl').replaceAll('${projectName}', String(projectName)).replaceAll('${domain}', String(domain));

  if (ssl) {
    config += `<VirtualHost *:80>
    ServerName ${domain}
    Redirect permanent / https://${domain}/
</VirtualHost>

<VirtualHost *:443>
    ServerName ${domain}

    SSLEngine on
    SSLCertificateFile ${sslCert || `/etc/letsencrypt/live/${domain}/fullchain.pem`}
    SSLCertificateKeyFile ${sslKey || `/etc/letsencrypt/live/${domain}/privkey.pem`}

`;
  } else {
    config += `<VirtualHost *:80>
    ServerName ${domain}

`;
  }

  config += `    # Logging
    ErrorLog \${APACHE_LOG_DIR}/${projectName}.error.log
    CustomLog \${APACHE_LOG_DIR}/${projectName}.access.log combined

    # Proxy settings
    ProxyPreserveHost On
    ProxyPass / http://127.0.0.1:${port}/
    ProxyPassReverse / http://127.0.0.1:${port}/

    # WebSocket support
    RewriteEngine On
    RewriteCond %{HTTP:Upgrade} websocket [NC]
    RewriteCond %{HTTP:Connection} upgrade [NC]
    RewriteRule ^/?(.*) ws://127.0.0.1:${port}/$1 [P,L]

    # Security headers
    Header always set X-Frame-Options "SAMEORIGIN"
    Header always set X-XSS-Protection "1; mode=block"
    Header always set X-Content-Type-Options "nosniff"
</VirtualHost>
`;

  return {
    filename: `${domain}.conf`,
    content: config,
    instructions: `
# Installation instructions for Apache:
1. Enable required modules: a2enmod proxy proxy_http proxy_wstunnel rewrite headers ssl
2. Save this file to /etc/apache2/sites-available/${domain}.conf
3. Enable site: a2ensite ${domain}
4. Test configuration: apache2ctl configtest
5. Reload Apache: systemctl reload apache2
${ssl ? `6. Obtain SSL certificate: certbot --apache -d ${domain}` : ''}
`
  };
}

/**
 * Generate Caddy configuration
 */
function generateCaddyConfig({ domain, projectName, port }) {
  const config = readTemplate('extracted', 'config-3.tpl').replaceAll('${projectName}', String(projectName)).replaceAll('${domain}', String(domain)).replaceAll('${port}', String(port));

  return {
    filename: 'Caddyfile',
    content: config,
    instructions: `
# Installation instructions for Caddy:
1. Add this configuration to /etc/caddy/Caddyfile
2. Reload Caddy: systemctl reload caddy
# Caddy automatically obtains and renews SSL certificates!
`
  };
}

/**
 * Generate Traefik configuration (Docker labels)
 */
function generateTraefikConfig({ domain, projectName, port }) {
  const config = readTemplate('extracted', 'config-4.tpl').replaceAll('${projectName}', String(projectName)).replaceAll('${domain}', String(domain)).replaceAll('${port}', String(port));

  return {
    filename: 'docker-compose.traefik.yml',
    content: config,
    instructions: `
# Installation instructions for Traefik:
1. Ensure Traefik is running with Docker provider enabled
2. Add the labels to your service in docker-compose.yml
3. Ensure the service is on the traefik-public network
4. Run: docker-compose up -d
`
  };
}

/**
 * Generate hosts file entry
 */
export function generateHostsEntry(domain, ip = '127.0.0.1') {
  return {
    entry: `${ip} ${domain}`,
    instructions: 'Add to /etc/hosts (requires sudo)'
  };
}

/**
 * Generate local SSL certificate with mkcert
 */
export async function generateLocalSSL(domain, outputDir = './certs') {
  try {
    // Check if mkcert is installed
    await execAsync('mkcert -version');

    // Create output directory
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate certificate
    const certPath = path.join(outputDir, `${domain}.pem`);
    const keyPath = path.join(outputDir, `${domain}-key.pem`);

    await execAsync(`mkcert -cert-file "${certPath}" -key-file "${keyPath}" "${domain}" "*.${domain}" localhost 127.0.0.1`);

    return {
      success: true,
      certPath,
      keyPath,
      instructions: `
SSL certificate generated successfully!
- Certificate: ${certPath}
- Key: ${keyPath}

First time? Run: mkcert -install
`
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      instructions: `
mkcert is not installed. Install it first:
- macOS: brew install mkcert
 - Linux: apt install mkcert || snap install mkcert

Then run: mkcert -install
`
    };
  }
}

export default {
  detectServers,
  generateVirtualHost,
  generateHostsEntry,
  generateLocalSSL,
  SERVER_TYPES
};
