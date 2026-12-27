<div align="center">
  <img src="https://raw.githubusercontent.com/thakurakshat1008-coder/BillMAte-AI/main/public/logo.svg" alt="BillMate AI" width="250" />
  <h1>BillMate AI</h1>
  <p><strong>One intelligent workspace for invoices, finances, and business operations.</strong></p>
  <p>
    <a href="https://billmateai.vercel.app/"><img src="https://img.shields.io/badge/Live%20App-Explore%20BillMate%20AI-635BFF?style=for-the-badge&logo=vercel&logoColor=white" alt="Live application" /></a>
    <a href="https://github.com/thakurakshat1008-coder/BillMAte-AI"><img src="https://img.shields.io/badge/GitHub-Source%20Repository-181717?style=for-the-badge&logo=github" alt="GitHub" /></a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/AI--Powered-Business%20Tools-7C3AED?style=flat-square" alt="AI powered" />
    <img src="https://img.shields.io/badge/India-GST%20%26%20INR-138A55?style=flat-square" alt="GST and INR" />
    <img src="https://img.shields.io/badge/Interface-Responsive-2563EB?style=flat-square" alt="Responsive" />
  </p>
</div>Overview
BillMate AI is an AI-assisted business management and financial operations platform that brings essential business workflows into one organised workspace. It combines GST-oriented invoicing, customer and product management, expense tracking, payment records, financial reporting, and AI-assisted document processing.

Designed with Indian business workflows in mind, BillMate AI uses INR-first financial workflows and supports GST calculations for intra-state and inter-state transactions. Its goal is to reduce repetitive administration, make business activity easier to understand, and help business owners stay on top of their numbers.

Live product: billmateai.vercel.app
Product Preview
The previews below are generated from the deployed public pages. Routes that require authentication may show a sign-in screen instead of private workspace content.
<p align="center">
  <a href="https://billmateai.vercel.app/">
    <img src="https://image.thum.io/get/width/1400/crop/900/noanimate/https://billmateai.vercel.app/" alt="BillMate AI live application preview" width="100%" />
  </a>
</p>
<p align="center"><sub>Live application preview · <a href="https://billmateai.vercel.app/">Open BillMate AI</a></sub></p><p align="center">
  <a href="https://billmateai.vercel.app/app/dashboard">
    <img src="https://image.thum.io/get/width/1400/crop/900/noanimate/https://billmateai.vercel.app/app/dashboard" alt="BillMate AI dashboard route preview" width="100%" />
  </a>
</p>
<p align="center"><sub>Dashboard route preview · Sign-in may be required to view workspace data.</sub></p>For permanent, high-quality screenshots, add reviewed captures of the signed-in dashboard, invoice editor, AI bill scanner, reports, and mobile layout under docs/screenshots/. Replace these live previews with repository-hosted captures when available. Never publish customer names, GSTINs, phone numbers, addresses, invoice details, or other private workspace data.

Core Capabilities
Invoicing and GST
- Create and manage invoices with GST-aware line-item calculations.
- Calculate CGST and SGST for intra-state transactions, or IGST for inter-state transactions.
- Add HSN/SAC details, shipping, and additional charges.
- Generate invoice PDFs using multiple layouts.
- Create credit notes, record cancellation reasons, and use guarded invoice status transitions.
- Generate UPI QR codes for supported payment workflows.
Customers and products
- Maintain customer profiles, billing and shipping details, categories, and credit limits.
- Import and export customer records using CSV.
- Generate customer account statements.
- Manage products and services with HSN/SAC details, purchase prices, and stock information.
- Apply stock adjustment safeguards to help prevent negative inventory.
Payments and expenses
- Maintain payment records and track invoice collections.
- Support Razorpay order, verification, refund, and webhook workflows when server-side configuration is enabled.
- Record and organise business expenses.
- Use expense approval states, vendor GSTIN details, recurring-expense flags, and export options.
- Review expense trends through visual summaries.
AI-assisted workflows
- Extract structured invoice information from uploaded bills using AI bill scanning.
- Review and edit extracted values before saving them.
- Detect potential duplicate bills.
- Ask the BillMate AI Copilot questions about business performance using available workspace context.
- Keep human review in the loop: AI-generated values should be checked before they are used in financial records.
Reports and insights
- Review revenue, collections, receivables, expenses, and estimated profit.
- Explore cash-flow and profit-and-loss views.
- Analyse customer-wise and product-wise performance.
- Review GST summaries, net GST payable estimates, and HSN/SAC summaries.
- Use Indian financial-year date filtering (April–March).
Workspace experience
- Switch between supported business workspaces.
- Choose Light, Dark, or System appearance.
- Adjust table density and review notifications.
- Explore the interactive 3D Studio experience.
Platform at a Glance
Area	Capabilities
Invoicing	GST-aware invoices, PDF layouts, credit notes, UPI QR
Financial operations	Payments, refunds, expenses, receivables
Customer management	Profiles, account statements, CSV workflows
Products and services	HSN/SAC details, pricing, stock adjustments
AI tools	Bill extraction and business finance Copilot
Analytics	Revenue, cash flow, expenses, GST and sales reports
Experience	Responsive interface, themes, 3D Studio
Integrations	Supabase, Gemini, Razorpay, Resend and WhatsApp hooks
Technology
- Frontend: React, TypeScript, Vite, Tailwind CSS
- Visualisation and motion: Recharts, Three.js, GSAP
- Backend services: Express-based API routes
- Data and authentication: Supabase integration with a browser-storage fallback mode
- AI: Google Gemini API integration
- Payments: Razorpay integration
- Communication: Resend and WhatsApp Business integration hooks
- Documents and utilities: jsPDF, QR code generation, Lucide icons
Architecture
BillMate AI separates the user-facing application from privileged integration workflows:
- The web interface provides invoicing, customer, product, expense, reporting, and workspace experiences.
- Server-side API handlers manage operations that require protected credentials, including AI requests and payment verification.
- Supabase can provide external database and authentication services when configured.
- A browser-storage fallback is present when Supabase configuration is absent. This fallback is not a production multi-user authentication or data-isolation solution.
- Third-party integrations are configuration-dependent; their presence in the codebase does not mean every deployment has credentials or live provider access configured.
Deployment and Access
BillMate AI is presented as a hosted web application.
- Live application: https://billmateai.vercel.app/
- Dashboard: https://billmateai.vercel.app/app/dashboard
- Source code: GitHub repository
This README intentionally focuses on the product, capabilities, architecture, and deployment-facing information. It does not include local development, package installation, or localhost instructions.

Available features depend on the deployment's environment variables and connected providers. AI, online payments, email, WhatsApp, and external database functionality require their corresponding services to be configured by the deployment operator.
Security and Data Integrity
The repository includes safeguards intended to support financial correctness and safer integration handling:
- Integer-paise arithmetic for financial calculations to reduce floating-point rounding errors.
- HMAC-SHA256 signature verification for supported Razorpay payment and webhook flows.
- Request validation and rate-limiting controls on selected API routes.
- Server-side handling of provider secrets rather than exposing secret keys in the browser.
- Human review of AI-extracted invoice data before it is saved.
- Security headers and origin/CORS checks in the application server configuration.
Deployment security notice: These controls do not replace a deployment-specific security review. Before using real business or customer data, verify Supabase Auth configuration, Row Level Security (RLS) policies, tenant isolation, server-side authorisation, webhook idempotency, backup procedures, and provider credentials. Do not use the browser-storage fallback as a substitute for production authentication or access control.
Responsible Use
BillMate AI provides business-management tools and GST-related calculations and summaries. Reports and tax figures should be reviewed against source records and applicable regulations. Do not represent the application as an official GST filing portal or a substitute for advice from a qualified tax professional unless those compliance and filing capabilities have been independently implemented and verified.
Roadmap
Potential areas for continued product development include:
- More comprehensive automated tests for invoice, tax, refund, and tenant-isolation workflows.
- Expanded audit trails and role-based access controls.
- More resilient webhook processing and reconciliation.
- Improved onboarding and guided workspace setup.
- More report exports and configurable business dashboards.
- A curated set of up-to-date product screenshots and walkthroughs.
Contributing
Contributions, bug reports, and thoughtful product suggestions are welcome.
1. Review the existing implementation and project conventions before proposing changes.
2. Keep financial calculations deterministic and covered by tests.
3. Never commit API keys, access tokens, customer records, or production data.
4. Include clear reproduction steps for bug reports.
5. Document configuration-dependent features and any required database changes.
Use the repository's Issues to report problems or suggest improvements.
License
Please refer to the repository's license file for the terms governing use, modification, and distribution. If no LICENSE file is present, the project owner should add one before presenting the repository as open source under a specific license.
<div align="center">
  <strong>BillMate AI</strong><br />
  <sub>Bring your business operations together.</sub><br /><br />
  <a href="https://billmateai.vercel.app/">Visit the live application</a>
  ·
  <a href="https://github.com/thakurakshat1008-coder/BillMAte-AI">Explore the repository</a>
</div>
