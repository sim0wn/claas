# Cloud Learning as a Service

This project is a cloud-based educational platform designed to facilitate hands-on lab learning for students in a multi-institutional, multi-cloud environment. It enables professors and admins to create, manage, and deploy isolated or shared lab environments (on AWS, Azure, or GCP) for courses, while providing real-time monitoring, automated feedback, and adaptive learning tools.
Key features include role-based access control, cost governance, progress tracking, and collaborative tools (e.g., peer reviews, discussion threads, and live instructor support). The platform emphasizes scalability, security, and observability, with automated provisioning, auditing, and cleanup to optimize resource usage and learning outcomes.

## Features

### **Authentication & Access**

- Passwordless login via magic links (email).
- Mandatory invites: users can only access the platform if invited by a professor or admin.
- Invite workflow: sent → accepted via link → account creation/association.
- Session management with expiration and revocation.
- Role-based access control (RBAC): Professor, Student, Institution Admin.

### **Institutions & Members**

- CRUD operations for institutions.
- Per-institution member management.
- Professors invite students via email with status tracking (pending, accepted, expired, revoked).
- Multi-institutional support: users can belong to multiple institutions.

### **Courses, Classes & Enrollments**

- CRUD for courses, modules, and classes.
- Link labs to specific classes.
- Student enrollment tracking per course and class.
- Progress monitoring and completion tracking.

### **Labs: Shared & Individual Modes**

#### **Shared Mode**

- Single deployment per class: professor deploys once, all students access the same endpoint/IP.
- Endpoint/IP persistence and management.
- Usage window control: start, end, and time-to-live (TTL) settings.
- Professor controls: restart, termination, and resource limits.

#### **Individual Mode**

- Per-student deployments: each student triggers their own isolated lab environment.
- Dedicated endpoint/IP per student session.
- Full isolation: students cannot interfere with each other.
- Individual reset and redeploy capabilities.
- Automatic TTL and cleanup per session.

### **Multi-Cloud Provisioning**

- Support for AWS, Azure, and GCP.
- Per-institution cloud credential configuration and management.
- Lab-level cloud account selection.
- Asynchronous provisioning pipeline: plan → validate → apply → running → destroy.
- Deploy state tracking and detailed event history.
- Automatic environment cleanup to prevent cost overruns.

### **Learning Outcomes & Progress**

- Structured learning objectives per lab linked to course outcomes.
- Granular progress tracking: completion status, setup time, error frequency, and debugging efficiency.
- Mastery-based lab variants and retry capability with improvement tracking.
- Skill badge system for achievement recognition.
- Comprehensive student progress dashboard with visual insights.

### **Feedback & Assessment**

- **Automated validation**: embedded test scripts, assertions, and linting with instant pass/fail results.
- **Rubric-based grading**: professor-defined rubrics with automated and manual scoring.
- **In-context code review**: side-by-side diff view with inline commenting and iteration support.
- **Progressive hints**: tiered hints that guide students without giving answers; hint usage tracked for instructor awareness.
- **Peer feedback**: optional peer review system (anonymized or attributed) for collaborative learning.
- **Lab reflection prompts**: structured questions to promote metacognition and surface misconceptions.
- **Multiple feedback modes**: real-time automated, submission-time batch, or professor-scheduled delivery.

### **Lab Management & Templates**

- Lab template library for quick lab creation.
- Lab versioning: track which version each student used.
- Multi-institutional lab sharing with privacy controls.
- Lab difficulty levels: guided (with hints), standard, and challenge variants.
- Prerequisite validation: pre-lab readiness checks and skill assessments.
- Lab environment auditing: complete command and change logs for compliance.

### **Costs & Governance**

- Pre-deploy cost estimation per lab and per student.
- Institution-level budget limits and concurrency controls.
- Deploy blocking when policy limits are exceeded.
- Cost reporting: breakdowns by lab, course, student, and time period.
- Student-facing cost awareness: post-session cost display and optimization suggestions.
- Automated resource cleanup and destroy pipelines to minimize residual costs.

### **Instructor Tools**

- Real-time alerts: notifications for stuck students (idle time, repeated failures, high error rates).
- In-lab chat: instructor can provide live support during student sessions.
- Cohort analytics: aggregate performance data to identify struggling groups and design improvements.
- Time-to-competency metrics: track learning velocity per objective.
- Solution walkthrough sharing: instructor can highlight canonical or exemplary student solutions.
- Lab performance analytics: identify labs with high failure rates for redesign.

### **Observability & Auditing**

- Session timeline: detailed event log for each lab deployment (start, errors, resets, completion).
- Provisioning logs: complete infrastructure-as-code execution history with validation results.
- Audit trail: comprehensive logging of invites, access, deploys, destroys, and user actions.
- Security compliance checks: automated validation of deployments against security policies.
- Dashboard: active sessions, deployment failures, cost trends, and progress overview.
- Exportable session reports: environment logs and audit records for compliance audits and evidence of work.

### **Collaboration & Discussion**

- Per-lab discussion threads: students post questions, professors and peers respond.
- Context-linked comments: discussions tied to specific steps, errors, or session events.
- Optional video walkthroughs: students can record and share lab session recordings.
- Peer review system: optional student-to-student code and configuration review.

### **Adaptive Learning**

- Scaffolding levels: auto-route students to appropriate difficulty based on performance.
- Prerequisite validation: pre-lab assessments identify and recommend review content.
- Difficulty recommendations: suggest next labs based on speed, errors, and learning outcomes.
- Adaptive feedback: hint level and feedback detail adjusted per student.

### **Notifications & Communication**

- Multi-channel alerts: email and in-app notifications for key events (lab ready, submission feedback, peer responses).
- Configurable notification preferences per role and institution.
- Digest summaries: weekly/daily aggregated reports for instructors on cohort progress.

## Tech Stack

- **Auth:** [Better Auth](https://better-auth.com/)
- **Back-end:** [Next.js Server Actions](https://nextjs.org/docs/app/guides/server-actions)
- **Database:** [Drizzle ORM](https://orm.drizzle.team/) & [PostgreSQL](https://www.postgresql.org/)
- **Framework:** [Next.js 16](https://nextjs.org/)
- **Front-end:** [React 19](https://react.dev/), [Tailwind CSS v4](https://tailwindcss.com/) & [shadcn/ui](https://ui.shadcn.com/)
- **Hosting**: [Vercel](https://vercel.com/home)
- **Input Validation:** [Zod 4](https://zod.dev/v4)
- **Language:** [TypeScript](https://www.typescriptlang.org/)
- **Mailing:** [Resend](https://resend.com/)

## Quick Start

First, run the development server:

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Terraform execution

Terraform execution is selected explicitly by `process.env.VERCEL === "1"`:

- Local development uses the installed `terraform` executable and
  `TERRAFORM_WORKSPACE_DIR` (default `/tmp/claas-deployments`).
- Vercel uses a remote executor adapter. Set `TERRAFORM_EXECUTOR_URL` to a
  trusted HTTPS endpoint and optionally `TERRAFORM_EXECUTOR_TOKEN` for bearer
  authentication. If `VERCEL=1` and the URL is missing, deploy, cost
  estimation, and destroy fail explicitly; they never fall back to a local
  executable.

The remote endpoint receives `POST` JSON with `deploymentId`, a Terraform
`command`, provider Terraform environment variables, and workspace files as
base64 strings (`main.tf`, `bootstrap.sh`, and any persisted state). It must
keep a workspace keyed by `deploymentId`, execute the command, and return
`{ "stdout": string, "stderr": string }`. This contract is an adapter boundary
for a separately deployed Terraform runner (for example a Sandbox, queue
worker, or workflow); this repository does not pretend to provide that
infrastructure or its credentials. The blueprint continues to reference
`bootstrap.sh`, so the bootstrap file is transferred with the workspace.
