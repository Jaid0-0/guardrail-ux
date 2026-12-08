# GuardrailUX: Human-Factors & Heuristic Audit Workbench

GuardrailUX is a usability evaluation and human-factors triage web application designed for UX researchers and safety-critical software teams. It uses a two-agent evaluation pipeline to audit UI workflows against Jakob Nielsen's 10 Usability Heuristics and separate low-risk cosmetic fixes from high-severity usability hazards that require mandatory human expert sign-off.

## Features
- **Two-Agent Audit Pipeline:** Agent 1 (UX Heuristic Auditor) identifies heuristic violations, while Agent 2 (Safety & Human-Factors Reviewer) critiques those findings and enforces human-in-the-loop gating for high-severity (`>= 3`) or error-prevention (`H5`) hazards.
- **Human-in-the-Loop Overrides:** Reviewers can override severity ratings, attach qualitative notes, and record human sign-offs.
- **Client-Side Persistence & Export:** Automatically saves audit states in `localStorage` and exports a structured Markdown audit report (`.md`).

## How to Run
No installation, build step, or API keys are required.
1. Download or clone this repository.
2. Open `index.html` in any modern web browser (Chrome, Safari, Firefox, or Edge), or visit the live GitHub Pages deployment.
3. Click **Run Two-Agent Audit** on the pre-loaded clinical dosing workflow (or paste your own UI flow), review the triaged findings, and click **Export Audit Report (.md)** to download the summary.