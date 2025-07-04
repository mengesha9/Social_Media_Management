# CRM System Architecture & Data Flow

## Overview

The CRM system is a distributed, event-driven architecture that integrates multiple services and third-party platforms (HubSpot, Fireflies, Cal.com, Slack, Claude) to automate meeting analysis, contact management, task notifications, booking management, and CRM data synchronization.

There are two main services:

- **@/express-api**: Node.js/Express TypeScript API, orchestrates CRM logic, integrations, and data processing.
- **@/agent-api**: Go-based API, acts as a secure webhook receiver and event forwarder, handling authentication and forwarding to express-api.

## High-Level Data Flow

1. **Meeting Event (Fireflies Webhook)**

   - Fireflies sends a webhook to `agent-api` when a meeting is transcribed.
   - `agent-api` verifies the webhook signature, parses the payload, and forwards it to `express-api` for processing.

2. **Booking Event (Cal.com Webhook)**

   - Cal.com sends a webhook to `agent-api` when bookings are created, updated, or canceled.
   - `agent-api` verifies the webhook signature and forwards it to `express-api` for processing.
   - Creates/updates contacts in both HubSpot and local database, tracks booking status.

3. **Meeting Processing (`express-api`)**

   - Receives meeting data (or notification) via `/crm/process-meeting`.
   - If only a notification, attempts to fetch full meeting data from Fireflies API.
   - Uses Claude to analyze the meeting (internal vs. external).
   - If internal: sends a notification to Slack.
   - If external: processes contacts/companies in HubSpot, creates/updates tasks.

4. **Task Management**

   - Periodic or triggered task checks via `/crm/tasks/check-and-notify`.
   - Fetches due tasks from HubSpot, sends reminders (e.g., via Slack), and marks tasks as notified to prevent duplicates.
   - Tasks can be marked as completed, triggering notifications.

5. **CRM Sync**

   - Manual or scheduled syncs with HubSpot via `/crm/sync`.
   - Supports incremental or full sync, with logs and stats endpoints for monitoring.

6. **Analytics & Fireflies Sync**
   - Fireflies analytics data can be synced for reporting and insights.

## @/agent-api

### Key Endpoints

- **POST `/crm/fireflies/webhook`**

  - Receives Fireflies webhook.
  - Verifies HMAC SHA-256 signature using `x-hub-signature` header.
  - Forwards normalized payload to `express-api` at `/crm/process-meeting`.
  - Handles errors gracefully, logs all events.

- **POST `/cal/webhook`**
  - Receives Cal.com webhook for booking events.
  - Verifies HMAC SHA-256 signature using `X-Cal-Signature-256` header.
  - Forwards payload to `express-api` at `/cal/webhook`.
  - Handles booking creation, updates, cancellations, and rescheduling.

#### Data Manipulation

- Only verifies, parses, and forwards data.
- No business logic or data storage.
- Webhook signature verification ensures authenticity for both Fireflies and Cal.com.

## @/express-api

### Main CRM Endpoints

| Endpoint                      | Method | Description                                                                                 |
| ----------------------------- | ------ | ------------------------------------------------------------------------------------------- |
| `/crm/process-meeting`        | POST   | Processes Fireflies meeting webhook, analyzes with Claude, updates HubSpot, notifies Slack. |
| `/crm/tasks/check-and-notify` | POST   | Checks for due tasks in HubSpot, sends reminders, marks as notified.                        |
| `/crm/tasks/due`              | GET    | Lists all due tasks from HubSpot (for debugging/testing).                                   |
| `/crm/tasks/:taskId/complete` | POST   | Marks a task as completed, sends completion notification.                                   |
| `/crm/sync`                   | POST   | Triggers CRM sync from HubSpot (incremental or full).                                       |
| `/crm/sync/logs`              | GET    | Retrieves CRM sync logs.                                                                    |
| `/crm/sync/stats`             | GET    | Retrieves CRM sync statistics.                                                              |
| `/crm/fireflies/sync`         | POST   | Triggers Fireflies analytics data sync.                                                     |
| `/crm/hubspot/health`         | GET    | Health check for HubSpot integration.                                                       |

### Cal.com Integration Endpoints

| Endpoint                           | Method | Description                                                                |
| ---------------------------------- | ------ | -------------------------------------------------------------------------- |
| `/cal/webhook`                     | POST   | Processes Cal.com booking webhooks, syncs with HubSpot and local database. |
| `/cal/bookings/contact/:contactId` | GET    | Retrieves all bookings for a specific contact.                             |
| `/cal/bookings/upcoming`           | GET    | Retrieves upcoming bookings with optional limit parameter.                 |
| `/cal/bookings/stats`              | GET    | Retrieves booking statistics and metrics.                                  |

#### Data Manipulation & Flow

- **Meeting Processing**

  - Validates and parses incoming meeting data.
  - If only a notification, fetches full data from Fireflies API.
  - Uses Claude to classify meeting type (internal vs. external).
  - Internal meetings: Notifies Slack.
  - External meetings: Processes contacts/companies in HubSpot, creates tasks.

- **Cal.com Booking Processing**

  - Receives booking events (created, confirmed, canceled, rescheduled).
  - Creates or updates contacts in HubSpot with booking information.
  - Syncs booking data to local database with contact association.
  - Tracks booking lifecycle and status changes.
  - Maps booking types to appropriate HubSpot lifecycle stages.

- **Task Management**

  - Fetches due tasks from HubSpot.
  - Checks if already notified (prevents duplicates using local tracking).
  - Sends reminders (e.g., via Slack).
  - Marks tasks as notified in the database.
  - Allows marking tasks as completed, with notifications.

- **CRM Sync**

  - Syncs contacts, companies, and activities from HubSpot.
  - Supports incremental/full sync with pagination.
  - Logs and stats available for monitoring.
  - Handles sync errors gracefully with detailed logging.

- **Fireflies Analytics**
  - Syncs analytics data for reporting.
  - Configurable date range (default: last 30 days).

#### Integrations

- **HubSpot**: Contact, company, and task management; lifecycle stage tracking.
- **Fireflies**: Meeting transcription and analytics; meeting data enrichment.
- **Cal.com**: Booking management, contact creation from bookings, meeting scheduling.
- **Slack**: Internal meeting notifications, task reminders, booking notifications.
- **Claude**: Meeting classification (internal/external), participant extraction.

## Sequence Diagrams

### Fireflies Meeting Processing Flow

```mermaid
sequenceDiagram
    participant Fireflies
    participant AgentAPI (Go)
    participant ExpressAPI (Node)
    participant Claude
    participant HubSpot
    participant Slack

    Fireflies->>AgentAPI (Go): POST /crm/fireflies/webhook (meeting event)
    AgentAPI (Go)->>ExpressAPI (Node): POST /crm/process-meeting
    ExpressAPI (Node)->>Fireflies: (optional) Fetch full meeting data
    ExpressAPI (Node)->>Claude: Analyze meeting type
    alt Internal Meeting
        ExpressAPI (Node)->>Slack: Send internal meeting notification
    else External Meeting
        ExpressAPI (Node)->>HubSpot: Update contacts/companies, create task
        ExpressAPI (Node)->>Slack: Send task notifications
    end
```

### Cal.com Booking Processing Flow

```mermaid
sequenceDiagram
    participant Cal.com
    participant AgentAPI (Go)
    participant ExpressAPI (Node)
    participant HubSpot
    participant LocalDB

    Cal.com->>AgentAPI (Go): POST /cal/webhook (booking event)
    AgentAPI (Go)->>ExpressAPI (Node): POST /cal/webhook
    ExpressAPI (Node)->>HubSpot: Find/create contact
    ExpressAPI (Node)->>HubSpot: Add booking note
    ExpressAPI (Node)->>LocalDB: Create/update booking record
    ExpressAPI (Node)->>LocalDB: Sync contact data
```

## Database Schema

### Key Tables

- **crm_contacts**: Local contact storage with HubSpot sync
- **crm_companies**: Company information synced from HubSpot
- **cal_bookings**: Cal.com booking records with contact associations
- **cal_webhook_logs**: Cal.com webhook processing logs
- **fireflies_users**: Fireflies user data for analytics
- **fireflies_meetings**: Meeting transcription data
- **notified_tasks**: Task notification tracking to prevent duplicates

### Contact Lifecycle Stages

The system maps various events to standardized lifecycle stages:

- **lead**: New contacts from meetings or bookings
- **demo**: Contacts who have attended product demonstrations
- **discovery**: Contacts in needs assessment phase
- **customer**: Closed deals and paying customers
- **networking**: Relationship building contacts
- **future**: Interested but not ready contacts
- **internal**: Company team members
- **hiring**: Recruitment-related contacts

## Error Handling & Security

- **Webhook signature verification** in `agent-api` ensures authenticity for both Fireflies and Cal.com.
- **Graceful error handling**: All endpoints return structured error messages and log errors.
- **Partial success**: Endpoints use HTTP 207 for partial failures (e.g., some notifications failed).
- **Environment variables**: Used for secrets and configuration.
- **Database constraints**: Foreign keys and unique constraints ensure data integrity.
- **Retry logic**: Automatic retries for transient failures with exponential backoff.
- **Logging**: Comprehensive logging for debugging and monitoring.

## Monitoring & Analytics

- **Sync logs**: Track all HubSpot sync operations with timestamps and results.
- **Webhook logs**: Monitor all incoming webhooks and processing status.
- **Task notifications**: Prevent duplicate notifications with local tracking.
- **Performance metrics**: Track processing times and success rates.
- **Error tracking**: Detailed error logging with context for debugging.
