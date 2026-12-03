# claas

[![License: MIT](https://img.shields.io/github/license/sim0wn/claas)](LICENSE)

A multi-cloud lab platform that provisions Terraform environments for courses.

**CLaaS** (Cloud Learning as a Service) is a Next.js web application for institutions, professors, and students to manage courses and deploy isolated or shared cloud laboratories across AWS, Azure, and GCP.

## Features

- **Multi-institution access & RBAC:** Organizations, email invitations, and `admin`, `professor`, and `student` roles powered by [Better Auth](https://better-auth.com/).
- **Passwordless authentication:** Email magic links and organization invite emails via [Resend](https://resend.com/) (logged to the server console in development).
- **Courses, lessons & labs:** Manage courses, lessons, student enrollments, and labs with shared or per-student deployment modes.
- **Multi-cloud Terraform provisioning:** Supports AWS (`aws`), Azure (`azurerm`), and GCP (`google`) credentials, converting HCL blueprints to Terraform JSON with `@cdktf/hcl2json`.
- **Dual Terraform runtime:** Executes locally via the `terraform` CLI or in isolated `@vercel/sandbox` environments when `VERCEL=1`.
- **Deployment streaming & recovery:** Real-time deployment log streaming, Terraform diagnostics, and recovery for stuck provisioning runs.
- **Cost estimation & governance:** Pre-deploy AWS pricing estimates, organization spend/reservation tracking, and deployment cost finalization.
- **Learning & collaboration tools:** Lab assertions, progressive hints, interactive terminal view, and per-lab discussion forums.

## Prerequisites

- [Bun](https://bun.sh/) (`1.3.11` or compatible)
- [PostgreSQL](https://www.postgresql.org/) database (e.g., local PostgreSQL or [Neon](https://neon.tech/))
- [Terraform](https://developer.hashicorp.com/terraform) CLI (required for local provisioning when `VERCEL` is not `"1"`)

## Installation

1. Clone the repository and install dependencies:

   ```sh
   git clone https://github.com/sim0wn/claas.git
   cd claas
   bun install
   ```

2. Create a `.env` file with your database URL and optional settings:

   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/claas"
   BETTER_AUTH_URL="http://127.0.0.1:3000"
   BETTER_AUTH_SECRET="replace-with-a-random-string-at-least-16-chars"
   # RESEND_API_KEY="re_..."
   # TERRAFORM_WORKSPACE_DIR="/tmp/claas-deployments"
   # TERRAFORM_SANDBOX_IMAGE=""
   ```

3. Push the Drizzle schema and seed sample data:

   ```sh
   bun run db:push
   bun run db:seed
   ```

## Usage

Start the development server:

```sh
bun dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in your browser.

If you ran `bun run db:seed`, you can sign in with any of the seeded accounts (`admin@claas.dev`, `professor@claas.dev`, `student1@claas.dev`, `student2@claas.dev`). Without `RESEND_API_KEY` set, magic-link sign-in URLs are printed to the development server console.

### Common scripts

| Command | Purpose |
|---|---|
| `bun dev` | Start the Next.js development server |
| `bun run build` | Build the production Next.js bundle |
| `bun run start` | Start the production server |
| `bun run lint` | Run ESLint |
| `bun run lint:fix` | Run ESLint with auto-fix |
| `bun run db:generate` | Generate Drizzle SQL migrations |
| `bun run db:push` | Push Drizzle schema to PostgreSQL |
| `bun run db:seed` | Seed sample users, organizations, courses, and labs |

## Configuration

Environment variables validated in [`src/config/env.config.ts`](src/config/env.config.ts):

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | PostgreSQL connection URL |
| `BETTER_AUTH_SECRET` | No | Dev fallback | Signing secret (minimum 16 characters; set in production) |
| `BETTER_AUTH_URL` | No | `http://127.0.0.1:3000` | Base URL for Better Auth callbacks |
| `RESEND_API_KEY` | No | — | Resend API key for sending magic-link and invite emails |
| `TERRAFORM_WORKSPACE_DIR` | No | `/tmp/claas-deployments` | Local directory for temporary Terraform workspaces |
| `TERRAFORM_SANDBOX_IMAGE` | No | — | Vercel Sandbox image with Terraform installed (used when `VERCEL=1`) |

### Terraform execution

Terraform execution mode is selected by `process.env.VERCEL === "1"`:

- **Local development:** Uses the installed `terraform` executable and `TERRAFORM_WORKSPACE_DIR`.
- **Vercel:** Uses `@vercel/sandbox` (requires Sandbox enabled and OIDC credentials on the Vercel project). If `TERRAFORM_SANDBOX_IMAGE` is omitted, the universal sandbox image is used.

Each Vercel operation runs in an isolated, non-persistent sandbox. Terraform state is saved to the deployment record and restored for subsequent plan/apply/destroy runs. HCL blueprints are converted to Terraform JSON in the temporary workspace so provider credentials can be injected without mutating the stored blueprint, and temporary credential-bearing files are removed before closing the workspace.

## Status

Active development (`v0.1.0`).

## License

[MIT](LICENSE) © Hálisson Ferreira da Cruz

---

Coding agents: see [AGENTS.md](AGENTS.md) (and [CLAUDE.md](CLAUDE.md)).
