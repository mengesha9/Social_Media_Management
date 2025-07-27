# Squib CRM Architecture Deep Dive

## Table of Contents
1. [Overview](#overview)
2. [Architecture Components](#architecture-components)
3. [Database Schema](#database-schema)
4. [Data Flow](#data-flow)
5. [Critical Functions](#critical-functions)
6. [File Structure](#file-structure)
7. [Integration Points](#integration-points)
8. [Key Features](#key-features)

## Overview

The Squib CRM is a sophisticated, event-driven customer relationship management system built with a distributed architecture. It integrates multiple third-party services (HubSpot, Fireflies, Cal.com, Slack, Claude AI) to provide automated meeting analysis, contact management, task notifications, booking management, and CRM data synchronization.

### Core Architecture
- **Frontend**: Next.js 15 App Router (TypeScript)
- **Backend API**: Express.js (TypeScript) 
- **Gateway API**: Go-based middleware for authentication and webhook handling
- **AI Orchestration**: Sigma Engine for AI agent management (separate from CRM-specific Claude integration)
- **AI Integration**: Claude AI for meeting analysis and content generation
- **Database**: PostgreSQL with Drizzle ORM
- **External Integrations**: HubSpot, Fireflies, Cal.com, Slack

## Architecture Components

### 1. Agent API (Go)
**Location**: `./agent-api/`
**Purpose**: Secure webhook receiver and authentication middleware

- **Primary Function**: Receives and validates webhooks from external services
- **Security**: HMAC SHA-256 signature verification for Fireflies and Cal.com
- **Role**: Acts as a secure gateway, forwarding validated requests to Express API
- **No Business Logic**: Pure middleware for security and routing

### 2. Express API (Node.js/TypeScript)  
**Location**: `./express-api/src/crm/`
**Purpose**: Core CRM business logic and orchestration

- **Meeting Processing**: Analyzes Fireflies data with Claude AI
- **HubSpot Integration**: Contact/company/task management
- **Data Synchronization**: Bidirectional sync with HubSpot
- **Task Management**: Automated follow-up and notifications
- **Slack Integration**: Internal notifications and task reminders

### 3. Frontend (Next.js 15)
**Location**: `./frontend/`
**Purpose**: Admin dashboard and CRM interface

- **Admin Panel**: Located at `./frontend/features/admin/crm/`
- **Contact Management**: Filtering, searching, and lifecycle tracking
- **Analytics Dashboard**: Meeting insights and performance metrics
- **Booking Management**: Cal.com integration interface

## Database Schema

### Core Tables

#### CRM Contacts (`crm_contacts`)
```typescript
- id: uuid (Primary Key)
- hubspotId: text (Unique, for HubSpot sync)
- email: text (Required)
- firstName, lastName: text
- phone, jobTitle: text
- lifecycleStage: enum (lead|customer|demo|networking|etc.)
- leadSource: text (tracking source attribution)
- companyId: uuid (Foreign Key to companies)
- hubspotScore: integer
- customProperties: jsonb (flexible HubSpot data)
- sync metadata: timestamps for HubSpot sync tracking
```

#### CRM Companies (`crm_companies`)
```typescript
- id: uuid (Primary Key)
- hubspotId: text (Unique)
- name: text (Required)
- domain, industry: text
- employeeCount: integer
- contact information: address, phone, website
- sync metadata: HubSpot sync timestamps
```

#### CRM Activities (`crm_activities`)
```typescript
- id: uuid (Primary Key)
- contactId, companyId: uuid (Foreign Keys)
- type: enum (note|call|email|meeting|task)
- subject, body, outcome: text
- scheduling: scheduledAt, completedAt, dueDate
- ownership: ownerUserId, ownerEmail
- sync metadata: HubSpot integration tracking
```

#### Cal.com Bookings (`cal_bookings`)
```typescript
- id: uuid (Primary Key)
- calBookingId: text (Cal.com ID)
- contactId: uuid (Links to CRM contact)
- eventTypeId, eventTypeName: Cal.com event details
- status: enum (created|confirmed|canceled|rejected|rescheduled|completed)
- scheduling: startTime, endTime, timezone
- attendee information: name, email, phone
- meeting metadata: meetingUrl, location
```

#### Sync Logs (`crm_sync_logs`)
```typescript
- Comprehensive sync tracking
- Statistics: contacts/companies/activities processed/created/updated
- Error tracking: errorCount, errorDetails (jsonb)
- Performance: duration, timestamps
- Incremental sync: lastHubspotModifiedDate tracking
```

### Lifecycle Stages
The system supports standardized contact lifecycle stages:
- **lead**: New prospects from meetings/bookings
- **demo**: Product demonstration attendees  
- **discover**: Needs assessment phase
- **customer**: Closed deals and paying customers
- **networking**: Relationship building contacts
- **future**: Interested but not ready prospects
- **internal**: Team members
- **hiring**: Recruitment-related contacts
- **quickchat**: Brief consultation contacts
- **catchall**: Contacts that don't fit other categories

## Data Flow

### 1. Fireflies Meeting Processing
```mermaid
sequenceDiagram
    participant FF as Fireflies
    participant GA as Agent API (Go)
    participant EA as Express API
    participant CL as Claude AI
    participant HS as HubSpot
    participant SL as Slack

    FF->>GA: Webhook: Meeting Transcribed
    GA->>EA: Validated Payload
    EA->>FF: Fetch Full Meeting Data (if needed)
    EA->>CL: Analyze Meeting Type & Extract Participants
    
    alt Internal Meeting
        EA->>SL: Send Internal Notification
    else External Meeting
        EA->>HS: Create/Update Contacts & Companies
        EA->>HS: Create Follow-up Tasks
        EA->>SL: Send Task Notifications
    end
```

### 2. Cal.com Booking Flow
```mermaid
sequenceDiagram
    participant CAL as Cal.com
    participant GA as Agent API (Go)
    participant EA as Express API
    participant HS as HubSpot
    participant DB as Local Database

    CAL->>GA: Booking Webhook
    GA->>EA: Validated Booking Data
    EA->>HS: Find/Create Contact
    EA->>HS: Add Booking Note
    EA->>DB: Create Booking Record
    EA->>DB: Sync Contact Data
```

### 3. CRM Sync Process
```mermaid
sequenceDiagram
    participant ADMIN as Admin Dashboard
    participant EA as Express API
    participant HS as HubSpot
    participant DB as Local Database

    ADMIN->>EA: Trigger Sync
    EA->>HS: Fetch Contacts (Paginated)
    EA->>HS: Fetch Companies (Paginated)
    EA->>DB: Upsert Contacts & Companies
    EA->>DB: Log Sync Statistics
    EA->>ADMIN: Return Sync Results
```

## Critical Functions

### HubSpot Integration Functions

#### `processFirefliesData`
**Location**: `express-api/src/crm/hubspot/hubspot-service.ts`
- **Input**: `firefliesData: FirefliesData`, `claudeData: ClaudeMeetingAnalysis | null`
- **Purpose**: Orchestrates complete meeting processing by creating/updating contacts and companies, adding meeting notes, and creating follow-up tasks in HubSpot
- **Output**: Processing results with contact counts, task creation status, and any errors

#### `makeRequest`
**Location**: `express-api/src/crm/hubspot/hubspot-service.ts`
- **Input**: `endpoint: string`, `method: string`, `data?: any`, `suppressNotFoundErrors?: boolean`
- **Purpose**: Core HTTP client for authenticated HubSpot API requests with comprehensive error handling and optional 404 suppression
- **Output**: Parsed JSON response data from HubSpot API

#### `findContactByEmail`
**Location**: `express-api/src/crm/hubspot/hubspot-service.ts`
- **Input**: `email: string`
- **Purpose**: Searches HubSpot's contact database for existing contacts using email address lookup via API
- **Output**: Complete contact data object or null if not found

### Data Synchronization Functions

#### `syncFromHubSpot`
**Location**: `express-api/src/crm/sync/crm-sync-service.ts`
- **Input**: `options: SyncOptions` (syncType, includeActivities)
- **Purpose**: Main orchestration method that coordinates the entire bidirectional sync process between HubSpot and local database
- **Output**: Comprehensive sync results with company/contact/activity counts, duration, and success status

#### `syncContacts`
**Location**: `express-api/src/crm/sync/crm-sync-service.ts`
- **Input**: `syncLogId: string`, `options: SyncOptions`
- **Purpose**: Syncs contacts from HubSpot to local database with intelligent create/update logic and duplicate detection
- **Output**: Detailed processing statistics (processed, created, updated, skipped counts)

#### `mapHubSpotContactToDb`
**Location**: `express-api/src/crm/sync/crm-sync-service.ts`
- **Input**: `contact: HubSpotContactFull`
- **Purpose**: Transforms HubSpot contact data format to database-compatible format with lifecycle stage mapping and company associations
- **Output**: Database-ready contact object with proper field mapping

### Meeting Processing Functions

#### `fetchMeetingData`
**Location**: `express-api/src/crm/fireflies/fireflies-service.ts`
- **Input**: `meetingId: string`
- **Purpose**: Retrieves complete meeting transcription data from Fireflies GraphQL API including transcript, participants, and AI-generated summary
- **Output**: Structured FirefliesData with comprehensive meeting information

#### `analyzeMeeting`
**Location**: `express-api/src/crm/claude/claude-service.ts`
- **Input**: `firefliesData: FirefliesData`
- **Purpose**: Uses Claude AI to analyze meeting transcripts, classify meeting type (internal/external), extract participant information, and generate task recommendations
- **Output**: Structured analysis results with participant data and recommended actions, or null on failure

#### `processWebhook`
**Location**: `express-api/src/crm/cal/cal-service.ts`
- **Input**: `webhookData: CalWebhookPayload`
- **Purpose**: Processes Cal.com webhook events for booking lifecycle management, creating or updating contacts based on booking information
- **Output**: Processing results with booking details and contact creation status

### Contact Management Functions

#### `getCRMContacts`
**Location**: `frontend/fetches/crm/getCRMContacts.ts`
- **Input**: `filters: CRMContactsFilters`, `pagination: CRMContactsPagination`
- **Purpose**: Retrieves paginated and filtered contacts from local database with advanced search capabilities including lifecycle stage and company filtering
- **Output**: Paginated contact data with total count and error handling

#### `createContactFromEmail`
**Location**: `express-api/src/crm/hubspot/hubspot-service.ts`
- **Input**: `email: string`, `firefliesData: FirefliesData`, `claudeData: ClaudeMeetingAnalysis | null`
- **Purpose**: Creates comprehensive HubSpot contact objects from email addresses, enriching with Fireflies meeting data and Claude AI analysis
- **Output**: Formatted contact data ready for HubSpot API submission

### Task Management Functions

#### `checkDueTasksAndNotify`
**Location**: `express-api/src/crm/task-check-service.ts`
- **Input**: None
- **Purpose**: Main automated method that checks HubSpot for due tasks, processes notifications, and prevents duplicate alerts using local tracking
- **Output**: Comprehensive task check results with notification success/failure statistics

#### `createTask`
**Location**: `express-api/src/crm/hubspot/hubspot-task-service.ts`
- **Input**: `taskRecommendation: ClaudeTaskRecommendation`, `contactIds: string[]`, `firefliesData: FirefliesData`
- **Purpose**: Creates new tasks in HubSpot based on Claude AI recommendations with proper contact associations and meeting context
- **Output**: Created task ID with reminder timestamp for tracking

#### `generateEmailForTask`
**Location**: `express-api/src/crm/claude/email-generator-service.ts`
- **Input**: `request: EmailGenerationRequest`
- **Purpose**: Generates AI-powered, personalized email content for task reminders using Claude, creating professional templates with context-aware messaging
- **Output**: Structured email data with subject line, body content, tone analysis, and optimal timing

### Database Operations

#### `handleCompanyForContact`
**Location**: `express-api/src/crm/hubspot/hubspot-service.ts`
- **Input**: `email: string`, `claudeParticipant: ClaudeParticipant | null`
- **Purpose**: Manages company creation or lookup for contacts using email domain analysis and Claude-extracted participant data for intelligent company association
- **Output**: Company ID for contact association in HubSpot

## File Structure

### Backend CRM Structure
```
express-api/src/crm/
├── crm-router.ts                    # Main API endpoint definitions
├── crm-docs.md                      # Architecture documentation
├── task-check-service.ts            # Automated task checking logic
├── cal/
│   ├── cal-router.ts               # Cal.com API endpoints
│   └── cal-service.ts              # Cal.com webhook processing
├── claude/
│   ├── claude-service.ts           # Meeting analysis with Claude AI
│   └── email-generator-service.ts  # AI-powered email generation
├── fireflies/
│   ├── fireflies-service.ts        # Fireflies GraphQL integration
│   └── fireflies-analytics-service.ts # Analytics data sync
├── hubspot/
│   ├── hubspot-service.ts          # Core HubSpot integration
│   └── hubspot-task-service.ts     # HubSpot task management
├── prompts/
│   ├── basePrompt.ts               # Claude AI prompt templates
│   ├── generalPrompt.ts            # General analysis prompts
│   └── demoPrompt.ts               # Demo-specific prompts
├── slack/
│   ├── slack-service.ts            # Slack notifications
│   └── task-notification-service.ts # Task reminder system
└── sync/
    └── crm-sync-service.ts         # HubSpot-to-database sync
```

### Frontend CRM Structure
```
frontend/features/admin/crm/
├── crm-panel.tsx                   # Main CRM dashboard component
├── crm-panel-client.tsx           # Client-side CRM interactions
├── components/
│   ├── charts/                     # Analytics visualizations
│   ├── filters/                    # Contact filtering components
│   ├── modals/                     # Contact detail modals
│   ├── panels/                     # Information display panels
│   └── widgets/                    # Dashboard widgets
└── views/
    └── individual-profile/         # Contact profile views
```

### Database Schema Structure
```
packages/db/src/schema/crm/
├── crm-schema.ts                   # Core CRM tables
├── crm-relations.ts               # Table relationships
├── cal-booking-schema.ts          # Cal.com booking tables
└── cal-booking-relations.ts       # Booking relationships
```

### API Routes Structure
```
frontend/app/api/admin/crm/
├── dashboard/route.ts              # CRM dashboard data API
├── stats/route.ts                  # CRM statistics API
├── lifecycle-history/route.ts     # Contact lifecycle tracking
└── cal/
    ├── bookings/
    │   ├── contact/[contactId]/route.ts # Contact bookings
    │   ├── stats/route.ts              # Booking statistics
    │   └── upcoming/route.ts           # Upcoming bookings
    └── meeting-types/route.ts          # Cal.com meeting types
```

## Integration Points

### HubSpot Integration
- **Authentication**: OAuth 2.0 with refresh token management
- **Data Sync**: Bidirectional sync for contacts, companies, and activities
- **Webhooks**: Contact and deal property changes (future implementation)
- **API Rate Limiting**: Built-in handling for HubSpot API limits

### Fireflies Integration
- **Webhooks**: Meeting transcription completion notifications
- **GraphQL API**: Full meeting data retrieval with participant details
- **Analytics Sync**: Meeting insights and team performance metrics
- **Authentication**: API key-based authentication

### Cal.com Integration  
- **Webhooks**: Booking lifecycle events (created, confirmed, cancelled, rescheduled)
- **Contact Creation**: Automatic contact creation from booking attendees
- **Meeting Types**: Dynamic meeting type synchronization
- **Booking Management**: Complete booking lifecycle tracking

### Slack Integration
- **Internal Notifications**: Meeting alerts for internal team meetings
- **Task Reminders**: Due task notifications with interactive buttons
- **Task Completion**: Interactive task completion workflow
- **Error Notifications**: System error alerts for administrators

### Claude AI Integration
- **Meeting Analysis**: Transcript analysis for internal vs external classification
- **Participant Extraction**: AI-powered participant identification and role detection
- **Task Generation**: Intelligent follow-up task recommendations
- **Email Generation**: Personalized email content for task reminders

## Key Features

### 1. Intelligent Meeting Processing
- **Automatic Classification**: AI determines internal vs external meetings
- **Participant Extraction**: Identifies external participants and their roles
- **Contact Enrichment**: Creates or updates HubSpot contacts with meeting context
- **Task Generation**: AI-recommended follow-up actions

### 2. Automated Task Management
- **Due Task Monitoring**: Continuous monitoring of HubSpot tasks
- **Smart Notifications**: Prevents duplicate notifications with local tracking
- **Interactive Completion**: Slack-based task completion workflow
- **AI-Generated Reminders**: Personalized email content for task follow-ups

### 3. Comprehensive Data Synchronization
- **Incremental Sync**: Efficient updates based on modification timestamps
- **Full Sync**: Complete data refresh when needed
- **Conflict Resolution**: Intelligent handling of data conflicts
- **Sync Monitoring**: Detailed logging and statistics tracking

### 4. Advanced Contact Lifecycle Management
- **Stage Tracking**: Historical tracking of contact lifecycle changes
- **Lead Source Attribution**: Tracks contact origin and attribution
- **Company Association**: Intelligent company creation and association
- **Custom Properties**: Flexible handling of HubSpot custom fields

### 5. Booking Integration
- **Seamless Sync**: Cal.com bookings automatically create CRM contacts
- **Lifecycle Mapping**: Booking types map to appropriate contact stages
- **Contact Enrichment**: Booking data enriches existing contact records
- **Analytics Integration**: Booking metrics integrated with CRM analytics

### 6. Error Handling & Monitoring
- **Graceful Degradation**: System continues operating with partial failures
- **Comprehensive Logging**: Detailed logging for all operations
- **Error Tracking**: Structured error collection and reporting
- **Health Checks**: System health monitoring endpoints

This CRM system represents a sophisticated integration of multiple services, providing automated contact management, intelligent meeting processing, and comprehensive task automation while maintaining data integrity and providing robust error handling throughout the entire workflow.