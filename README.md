# Singapore Income Tax Relief Calculator

Free open-source resident income tax and relief calculator by Youth Money Mojo SG. YA 2027 (2026 income) and YA 2026 (2025 income). Educational estimates only, not affiliated with IRAS or CPF Board.

## Run
Node 22 recommended.
- npm install
- npm run dev
- npm test
- npm run build

Deploy dist/ to Cloudflare Pages (build command npm run build). No environment variables, backend, accounts or database. All financial inputs stay in browser memory and reset on refresh. No analytics.

See docs/MVP.md and docs/TAX_RULES.md for scope, assumptions and release validation. The official IRAS workbook has not yet been independently reconciled against the implementation. Graduated PR rates are supported for a constant PR year. Changes in PR status or age band and multiple employers require actual CPF override. Other complex reliefs require verified manual amounts. MIT licence.
