import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export const IIS_LEGACY_SERVER_TYPE = 'iis';

export async function checkIisWindowsLegacy() {
  const result = {
    type: IIS_LEGACY_SERVER_TYPE,
    running: false,
    version: null,
    configPath: null
  };

  try {
    const { stdout } = await execAsync('sc query w3svc 2>nul');
    if (stdout.includes('RUNNING')) {
      result.running = true;
      result.configPath = 'C:\\inetpub\\wwwroot';
    }
  } catch {
    // best-effort legacy behavior
  }

  return result;
}

export function generateIisConfigWindowsLegacy({ domain, projectName, port }) {
  const content = `<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="${projectName}" stopProcessing="true">
          <match url="(.*)" />
          <action type="Rewrite" url="http://localhost:${port}/{R:1}" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>`;

  return {
    filename: 'web.config',
    content,
    instructions: [
      '# Installation instructions for IIS (legacy):',
      '1. Install URL Rewrite Module',
      '2. Install Application Request Routing (ARR)',
      '3. Enable proxy in ARR',
      `4. Create new site in IIS with binding for ${domain}`,
      '5. Copy web.config to the site root',
      '6. Restart IIS: iisreset'
    ].join('\n')
  };
}
