============================================================
[1] PROJECT OVERVIEW & GOALS
============================================================

Build a full-stack team collaboration platform called "SyncSpace" that improves coordination, communication, and workflow automation for distributed and hybrid teams.

Primary goals:
1. Centralize team communication (channels, threads, DMs)
2. Streamline task and project management with smart automation
3. Simplify file sharing and real-time document collaboration
4. Integrate Google Cloud services for intelligence and scalability
5. Provide analytics dashboards for team productivity insights

Target users: Remote/hybrid teams of 5–500 people across departments (engineering, marketing, operations).

Core design principles:
- Fast and responsive UI (sub-100ms interactions)
- Mobile-first, progressive web app (PWA)
- Role-based access control (Admin / Manager / Member / Guest)
- End-to-end security and compliance (SOC 2, GDPR-ready)
- Developer-extensible via webhooks and REST/GraphQL API

============================================================
[2] TECH STACK & ARCHITECTURE
============================================================

FRONTEND:
- Framework: React 18 + TypeScript with Next.js 14 (App Router)
- State management: Zustand + React Query (TanStack)
- Styling: Tailwind CSS + Radix UI primitives
- Real-time: Socket.io client / WebSocket
- PWA: next-pwa with offline-first support

BACKEND:
- Runtime: Node.js with Express or Fastify
- API: GraphQL (Apollo Server) + REST endpoints for webhooks
- Auth: Google OAuth 2.0 + JWT (access + refresh tokens)
- Real-time engine: Socket.io server with Redis adapter

GOOGLE CLOUD SERVICES (core integrations):
- Cloud Run — containerized microservices (auto-scaling, serverless)
- Cloud SQL (PostgreSQL) — relational data (users, teams, projects, tasks)
- Firestore — real-time messaging and presence data
- Cloud Pub/Sub — async event messaging between services
- Cloud Storage — file uploads, attachments, document storage
- Vertex AI — AI-powered features (smart summaries, task suggestions)
- Google Meet API — in-app video conferencing integration
- Google Workspace APIs — Docs, Sheets, Calendar sync
- Cloud Armor + IAP — security, DDoS protection, access proxy
- Cloud Logging + Monitoring — observability and alerting

INFRASTRUCTURE:
- Containerized with Docker + deployed via Cloud Run
- Terraform for infrastructure as code (IaC)
- CI/CD: Cloud Build + GitHub Actions
- CDN: Cloud CDN with global load balancer

============================================================
[3] CORE MODULES TO BUILD
============================================================

Build the following core modules:

1. MESSAGING & CHANNELS
   - Workspace channels (public/private) and direct messages
   - Threaded replies, emoji reactions, message pinning
   - @mentions, rich text editor (links, code blocks, bold/italic)
   - Message search with full-text indexing (Cloud Search)
   - Powered by Firestore for real-time delivery + read receipts

2. TASK & PROJECT MANAGEMENT
   - Projects with Kanban board, list view, and Gantt timeline
   - Tasks with assignees, due dates, priority, labels, subtasks
   - Automations: "When task moves to Done → notify channel"
   - AI task suggestions using Vertex AI (based on past patterns)
   - Google Calendar sync for due dates and milestones

3. FILE & DOCUMENT COLLABORATION
   - Drag-and-drop file upload to Cloud Storage
   - Inline file preview (PDF, images, videos)
   - Google Docs / Sheets embed and co-editing via Workspace API
   - Folder structure per project + global search

4. VIDEO & MEETINGS
   - Schedule and launch Google Meet calls from inside the app
   - Calendar integration to show upcoming meetings
   - Auto-generated AI meeting summaries via Vertex AI after calls

5. NOTIFICATIONS & ACTIVITY FEED
   - Real-time push notifications (web + mobile via FCM)
   - Notification preferences per channel/project
   - Unified activity feed (who did what, when)
   - Daily digest emails using Cloud Tasks + SendGrid

6. PEOPLE & TEAM DIRECTORY
   - User profiles with roles, skills, timezone, status
   - Team hierarchy and org chart view
   - Presence indicators (online / away / in a meeting)

============================================================
[4] GOOGLE CLOUD AI FEATURES
============================================================

Integrate Google Cloud AI throughout the product using Vertex AI:

1. SMART SUMMARIES
   - Summarize long message threads with one click using Gemini API (via Vertex AI)
   - Auto-generate meeting notes from Google Meet transcripts
   - Summarize project status from task activity feed

2. AI TASK ASSISTANT
   - Suggest task assignees based on workload and past patterns
   - Auto-estimate task effort based on description similarity
   - Flag overdue risks and surface bottlenecks proactively

3. INTELLIGENT SEARCH (Cloud Search / Vertex AI Matching Engine)
   - Semantic search across messages, files, tasks, and docs
   - "Did anyone discuss X last week?" natural language queries
   - Contextual suggestions while typing in search bar

4. WRITING ASSISTANT
   - AI-powered message drafting with tone suggestions
   - Auto-correct and grammar fix (on-demand)
   - Translate messages to team members' preferred language

5. SENTIMENT & HEALTH MONITORING (optional/admin only)
   - Detect team communication health trends
   - Surface teams with low engagement or high stress signals
   - Privacy-first: aggregated only, no individual tracking

All AI calls should be rate-limited, logged, and cost-tracked per workspace.

============================================================
[5] DATA MODELS & SCHEMA
============================================================

Design the following data models:

POSTGRESQL (Cloud SQL) — persistent relational data:
- users: id, name, email, avatar_url, timezone, status, created_at
- workspaces: id, name, slug, plan, owner_id, settings_json
- workspace_members: workspace_id, user_id, role (admin/manager/member/guest)
- channels: id, workspace_id, name, type (public/private/dm), created_by
- channel_members: channel_id, user_id, last_read_at
- projects: id, workspace_id, name, description, color, status
- tasks: id, project_id, title, description, assignee_id, due_date, priority, status, parent_task_id
- files: id, workspace_id, uploader_id, name, url, size, mime_type, project_id

FIRESTORE — real-time / high-frequency data:
- messages/{workspace_id}/channels/{channel_id}/messages/{msg_id}
  Fields: content, sender_id, timestamp, reactions, thread_count, edited_at
- presence/{user_id}
  Fields: status, last_seen, current_channel_id
- notifications/{user_id}/items/{notif_id}
  Fields: type, payload, read, created_at

CLOUD STORAGE — bucket structure:
- /{workspace_id}/files/{project_id or "general"}/{uuid}/{filename}
- /{workspace_id}/avatars/{user_id}

Index all PostgreSQL foreign keys. Use Firestore composite indexes for message queries (channel_id + timestamp). Set Cloud Storage lifecycle rules to archive files older than 1 year.

============================================================
[6] SECURITY, AUTH & COMPLIANCE
============================================================

Implement a secure, enterprise-ready auth and compliance layer:

AUTHENTICATION:
- Primary: Google OAuth 2.0 (Sign in with Google)
- Secondary: Email + password with bcrypt hashing
- Session: JWT access tokens (15 min) + refresh tokens (30 days) stored in httpOnly cookies
- MFA: TOTP-based 2FA support (optional per workspace)

AUTHORIZATION (RBAC):
- Workspace roles: Admin > Manager > Member > Guest
- Resource-level permissions: can admins see all private channels? can guests access projects?
- Implement middleware to enforce permissions on every API route
- Audit log all permission changes (stored in Cloud Logging)

DATA SECURITY:
- All data encrypted at rest (Cloud SQL + Cloud Storage default encryption)
- TLS 1.3 for all data in transit
- Workspace data isolation: every query must be scoped by workspace_id
- PII fields (email, name) encrypted at the application layer before storage

COMPLIANCE FEATURES:
- Data export: workspace admins can export all data as JSON/CSV (GDPR right to portability)
- Account deletion: hard-delete user PII within 30 days of request
- Data residency: allow workspace to select GCP region (US, EU, APAC)
- Retention policies: auto-delete messages older than N days (configurable)

NETWORK SECURITY:
- Cloud Armor WAF rules (block SQL injection, XSS, DDoS)
- Identity-Aware Proxy (IAP) for internal services
- VPC with private subnets for Cloud SQL, no public IP