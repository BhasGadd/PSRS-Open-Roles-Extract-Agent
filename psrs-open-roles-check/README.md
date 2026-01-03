# PSRS E2E Automation (Download + Offline Master Update)

This folder contains a Playwright test that:
- Logs into PSRS
- Exports “Open Roles No Candidate Info” as XLSX
- Moves it to your configured input folder
- Invokes the offline psrs_agent to update a canonical Master workbook

The script is parameterized via a JSON config and optional environment variables, so each user can adapt paths with minimal changes.

## 1) Prerequisites

- Windows 10/11
- Node.js 18+ (20+ recommended)
- Python 3.11+ on PATH (the `py` launcher is recommended; falls back to `python`, then `python3`)
- Git (optional, for versioning)

Playwright browsers (Chromium) will be installed via an npm script.

Python packages for the agent (if using external psrs_agent environment):
- pandas
- openpyxl
- any other deps your `psrs_agent` requires

## 2) Install

From the project root (C:\Users\Bhaskar Gaddam\playwright-project):

```
npm install
npm run psrs:browsers
```

This installs Node deps and Playwright browsers.

## 3) Configuration

Edit `psrs-open-roles-check/config/psrs_runner.json`:

```
{
  "externalAgentParent": "C:\\Users\\Someone\\Documents\\PROJECTS\\cline-tests",
  "agentConfigPath": "config\\psrs_agent.yaml",

  "inputDir": "${USERPROFILE}\\Documents\\My Docs\\MIGRATION_PRACTICE\\1. PSRS - Open Roles & Fulfilment\\input",
  "masterPath": "${USERPROFILE}\\Documents\\My Docs\\MIGRATION_PRACTICE\\1. PSRS - Open Roles & Fulfilment\\PSRS_Master_OpenRoles.xlsx",
  "seedMasterPath": "${USERPROFILE}\\Documents\\My Docs\\MIGRATION_PRACTICE\\1. PSRS - Open Roles & Fulfilment\\Seeds\\PSRS_Master_OpenRoles_seed.xlsx",

  "criteriaValue": "GDC_IN_Migration_Practice_OpenRoles",
  "email": "",

  "pythonLaunchers": ["py", "python", "python3"],
  "downloadExportType": "xlsx",

  "timeouts": {
    "pageReadyMs": 120000,
    "downloadWaitMs": 120000,
    "totalTestMs": 600000
  }
}
```

Notes:
- Paths support `${USERPROFILE}` token, which expands at runtime.
- `externalAgentParent` must be the parent directory that contains the `psrs_agent` folder.
  - If you leave `externalAgentParent` empty, the script will fall back to the bundled `psrs_agent` under `psrs-open-roles-check\psrs_agent`.
- `agentConfigPath` is resolved relative to the chosen agent parent if not absolute (YAML is the agent default).
- `seedMasterPath` is optional. If the Master workbook does not exist and a seed is provided, the script will run with `--seed-master` once, then commit.

Optional environment overrides (Windows CMD syntax):
- `set PSRS_EXTERNAL_PARENT=C:\path\to\cline-tests`
- `set PSRS_AGENT_CONFIG=C:\path\to\config\psrs_agent.yaml`
- `set PSRS_INPUT_DIR=C:\path\to\input`
- `set PSRS_MASTER_PATH=C:\path\to\PSRS_Master_OpenRoles.xlsx`
- `set PSRS_SEED_MASTER_PATH=C:\path\to\seed.xlsx`
- `set PSRS_CRITERIA=GDC_IN_Migration_Practice_OpenRoles`
- `set PSRS_EMAIL=someone@oracle.com`
- `set PSRS_PY_LAUNCHERS=py,python,python3`

## 4) Run

From the project root:

Headed (recommended for SSO/passkey prompts):
```
npm run psrs:run
```

Headless (only if your SSO flow allows it):
```
npm run psrs:run:headless
```

What it does:
- Navigates to PSRS
- Exports XLSX (not CSV)
- Moves file to `inputDir`
- Invokes Python: `-m psrs_agent.cli --mode offline --config <yaml> --input <xlsx> --master <master> [--seed-master <seed>] --commit`

## 5) Using an external vs bundled psrs_agent

- External: Set `externalAgentParent` to the directory that contains `psrs_agent` and ensure Python can import it.
  - The script sets `PYTHONPATH` to that parent and runs with `cwd` there.
- Bundled: Leave `externalAgentParent` empty. The script will use the bundled `psrs_agent` under `psrs-open-roles-check\psrs_agent` and resolve `agentConfigPath` relative to that.

## 6) Troubleshooting

- “Could not run psrs_agent offline”: Ensure Python is on PATH and `py` or `python` works in your shell. Also verify `agentConfigPath` exists.
- “Master workbook not found for commit”: Provide a seed at `seedMasterPath`, or create the Master at the path specified in `masterPath`.
- “Workbook contains no default style” (openpyxl warning): Safe to ignore unless your formatting depends on default styles.
- If Microsoft Store’s “python” alias interferes, use `py` or disable the app execution alias in Windows settings.

## 7) Packaging/Sharing

To share with other teams:
- Provide the entire folder `psrs-open-roles-check` (and optionally `psrs_agent` if you want the bundled option).
- Include this README and `config/psrs_runner.json`.
- Receivers should:
  1) Install Node and Python
  2) Run `npm install` and `npm run psrs:browsers` from the project root
  3) Update `psrs_runner.json` paths (or set env overrides)
  4) Run `npm run psrs:run`

Logs/Changelogs/Backups:
- Changelogs and agent run logs are typically written under the agent’s logs folder (e.g., under the external or bundled agent parent).
- Backups are stored alongside your configured Master path’s Backups folder.
