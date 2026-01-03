import { test } from '@playwright/test';
import { chromium } from 'playwright';

test.setTimeout(600000);

//(async () => {
test('test', async () => {
  const context = await chromium.launchPersistentContext(
    './chrome-oracle-profile',
    {
      channel: 'chrome',
      headless: false,
      viewport: null,
      acceptDownloads: true,
    }
  );

  const page = await context.newPage();

  // Load configuration and environment overrides
  const path = require('path');
  const fs = require('fs');
  function expandTokens(s) { return s ? s.replace(/\$\{USERPROFILE\}/g, process.env.USERPROFILE || '') : s; }
  const runnerCfg = require(path.resolve(__dirname, 'config', 'psrs_runner.json'));
  const ENV = process.env;
  // Agent parent: prefer external if provided, else fall back to bundled parent (this folder)
  const EXTERNAL_PSRS_PARENT = (ENV.PSRS_EXTERNAL_PARENT || runnerCfg.externalAgentParent || '').trim();
  const AGENT_PARENT = EXTERNAL_PSRS_PARENT ? expandTokens(EXTERNAL_PSRS_PARENT) : path.resolve(__dirname);
  // Agent YAML config resolution (relative to chosen agent parent if not absolute)
  const CONFIG_ENV = (ENV.PSRS_AGENT_CONFIG || '').trim();
  const CONFIG_YAML = CONFIG_ENV
    ? (path.isAbsolute(CONFIG_ENV) ? CONFIG_ENV : path.join(AGENT_PARENT, CONFIG_ENV))
    : (path.isAbsolute(runnerCfg.agentConfigPath) ? runnerCfg.agentConfigPath : path.join(AGENT_PARENT, runnerCfg.agentConfigPath));
  // Paths used by the run (allow env overrides + ${USERPROFILE})
  const TARGET_INPUT_DIR = path.normalize(expandTokens(ENV.PSRS_INPUT_DIR || runnerCfg.inputDir));
  const MASTER_PATH = path.normalize(expandTokens(ENV.PSRS_MASTER_PATH || runnerCfg.masterPath));
  const SEED_MASTER_PATH = path.normalize(expandTokens(ENV.PSRS_SEED_MASTER_PATH || runnerCfg.seedMasterPath));
  // UI parameters and timeouts
  const CRITERIA = (ENV.PSRS_CRITERIA || runnerCfg.criteriaValue || '').trim();
  const EMAIL = (ENV.PSRS_EMAIL || runnerCfg.email || '').trim();
  const PY_LAUNCHERS = (ENV.PSRS_PY_LAUNCHERS ? ENV.PSRS_PY_LAUNCHERS.split(',').map(s => s.trim()) : (runnerCfg.pythonLaunchers || ['py', 'python', 'python3'])).filter(Boolean);
  const EXPORT_TYPE = (runnerCfg.downloadExportType || 'xlsx').toLowerCase();
  const TIMEOUT_PAGE = (runnerCfg.timeouts && runnerCfg.timeouts.pageReadyMs) || 120000;
  const TIMEOUT_DOWNLOAD = (runnerCfg.timeouts && runnerCfg.timeouts.downloadWaitMs) || 120000;

  if (!fs.existsSync(CONFIG_YAML)) {
    throw new Error('Missing agent YAML config at: ' + CONFIG_YAML);
  }
  try { fs.mkdirSync(TARGET_INPUT_DIR, { recursive: true }); } catch {}
  try { fs.mkdirSync(path.dirname(MASTER_PATH), { recursive: true }); } catch {}
  
//  await page.goto('https://signon-int.oracle.com/signin');
//  await page.goto('https://psrs.oraclecorp.com/ords/r/psrs/psrs/home?session=11406222852213',{ waitUntil: 'networkidle' });
  await page.goto('https://psrs.oraclecorp.com/ords/r/psrs/psrs/home?session=11406222852213');
  await page.getByRole('textbox', { name: 'Enter your Oracle email' }).click();
  await page.getByRole('textbox', { name: 'Enter your Oracle email' }).fill(EMAIL || 'bhaskar.r.gaddam@oracle.com');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Verify passkey on device' }).click();
  await page.getByRole('button', { name: 'Main Navigation' }).waitFor({ timeout: TIMEOUT_PAGE });
  await page.getByRole('button', { name: 'Main Navigation' }).click();
  await page.getByRole('treeitem', { name: 'Quick Links' }).click();
  await page.locator('.a-TreeView-toggle').first().click();
  await page.getByRole('treeitem', { name: 'Open Roles' }).click();
//  await page.goto('https://psrs.oraclecorp.com/ords/r/psrs/psrs/open-roles-details?clear=405&session=11406222852213');
//  await page.locator('.a-Icon._a-Collapsible-icon').first().click();
//  await page.locator('.a-Icon._a-Collapsible-icon').first().click();

  await page.waitForTimeout(15000); // 15 seconds sleep

  await page.getByLabel('Criteria', { exact: true }).waitFor({ timeout: TIMEOUT_PAGE });  
  await page.getByLabel('Criteria', { exact: true }).selectOption(CRITERIA || 'GDC_IN_Migration_Practice_OpenRoles');

  await page.waitForTimeout(15000); // 15 seconds sleep

  await page.getByRole('button', { name: 'Open Roles', exact: true }).click();
  await page.getByLabel('Export 1: Open Roles No Candidate Info').waitFor({ timeout: TIMEOUT_PAGE });

  await page.waitForTimeout(10000); // 10 seconds sleep


//  await page.goto('https://psrs.oraclecorp.com/ords/r/psrs/psrs/open-roles-details?session=11406222852213');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: TIMEOUT_DOWNLOAD }),
    page.getByLabel('Export 1: Open Roles No Candidate Info').getByText(EXPORT_TYPE).click()
  ]);

  // path/fs already required above via config section
  const fileName = download.suggestedFilename();
  const downloadsDir = path.join(process.env.USERPROFILE || 'C:\\Users\\Bhaskar Gaddam', 'Downloads');
  const finalPath = path.join(downloadsDir, fileName);
  await download.saveAs(finalPath);
  console.log('Saved:', finalPath);

  // Post-download automation: clean input dir, move file, run offline agent
  // Paths and config are loaded from psrs_runner.json and environment (see config section above)

  // Ensure target input directory exists
  try { fs.mkdirSync(TARGET_INPUT_DIR, { recursive: true }); } catch {}

  // Delete existing files in target input directory (files only)
  try {
    const entries = await fs.promises.readdir(TARGET_INPUT_DIR, { withFileTypes: true });
    for (const e of entries) {
      if (e.isFile()) {
        const p = path.join(TARGET_INPUT_DIR, e.name);
        await fs.promises.unlink(p).catch(() => {});
      }
    }
  } catch (e) {
    console.warn('Could not clean input directory:', e && e.message ? e.message : e);
  }

  // Move the downloaded file into the input folder
  const targetPath = path.join(TARGET_INPUT_DIR, fileName);
  try {
    await fs.promises.rename(finalPath, targetPath);
    console.log('Moved to:', targetPath);
  } catch (e) {
    console.error('Failed to move file:', e && e.message ? e.message : e);
    throw e;
  }

  // Verify we have an XLSX to feed the offline agent
  if (path.extname(targetPath).toLowerCase() !== '.xlsx') {
    throw new Error(`Expected .xlsx export; got ${path.extname(targetPath)}. Switch export to 'xlsx' before running offline update.`);
  }

  // Trigger offline Python agent to update the master workbook
  const { spawn } = require('child_process');
  // Ensure local/external psrs_agent is importable by Python via PYTHONPATH
  // IMPORTANT: PYTHONPATH must include the PARENT directory that contains the 'psrs_agent' package.
  const PSRS_PARENT_DIR = path.resolve(__dirname);
  const PYTHONPATH_ENTRIES = [(EXTERNAL_PSRS_PARENT || AGENT_PARENT), process.env.PYTHONPATH].filter(Boolean);
  const PY_ENV = {
    ...process.env,
    PYTHONPATH: PYTHONPATH_ENTRIES.join(path.delimiter)
  };

  // Try multiple Python launchers to run the offline agent
  const pythonCandidates = [
    process.env.PSRS_PYTHON,
    ...PY_LAUNCHERS
  ].filter(Boolean);

  let exitCode = 1;
  let chosenCmd = '';

  // Build Python args with conditional seeding if Master is missing
  const baseArgs = [
    '-m', 'psrs_agent.cli',
    '--mode', 'offline',
    '--config', CONFIG_YAML,
    '--input', targetPath,
    '--master', MASTER_PATH
  ];
  let pyArgs = [...baseArgs];
  if (fs.existsSync(MASTER_PATH)) {
    pyArgs.push('--commit');
  } else if (fs.existsSync(SEED_MASTER_PATH)) {
    pyArgs.push('--seed-master', SEED_MASTER_PATH, '--commit');
    console.log('Master not found. Seeding from:', SEED_MASTER_PATH);
  } else {
    throw new Error('Master not found and seed file missing. Provide seed at ' + SEED_MASTER_PATH + ' or create Master at ' + MASTER_PATH);
  }

  for (const cmd of pythonCandidates) {
    console.log(`Attempting offline update via launcher: ${cmd}`);
    const proc = spawn(cmd, pyArgs, { stdio: 'inherit', shell: false, env: PY_ENV, cwd: AGENT_PARENT });

    // eslint-disable-next-line no-await-in-loop
    exitCode = await new Promise((resolve) => {
      proc.on('close', (code) => resolve(code ?? 1));
      proc.on('error', (err) => {
        console.error(`Failed to start with ${cmd}:`, err && err.message ? err.message : err);
        resolve(1);
      });
    });

    if (exitCode === 0) {
      chosenCmd = cmd;
      break;
    }
  }

  if (exitCode !== 0) {
    throw new Error('Could not run psrs_agent offline. Ensure the package is installed in a reachable Python environment or set PSRS_PYTHON to a suitable launcher.');
  }

  console.log(`Offline update completed successfully via: ${chosenCmd}`);


// wait for file materialization  
//  await download.path();

// Choose your folder
//  const fileName = download.suggestedFilename();
//  const finalPath = `C:\Users\Bhaskar Gaddam\Downloads\${fileName}`;

// Save permanently
//  await download.saveAs(finalPath);
//  console.log('Saved:', finalPath);
  

// close ONLY after saving
  await context.close();
});
