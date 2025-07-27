# Meeting Assignment System - Implementation Plan

## Executive Summary

This document outlines the implementation of a meeting assignment system that automatically and manually assigns meetings from the `meetings` table (Fireflies data) to registered users in the platform. The system will enable tracking of meetings per user for individual analytics and reporting.


IMPORTANT: USE THIS DOCUMENT AS A REFERENCE FOR THE IMPLEMENTATION. IT SHOULD BE USED AS GUIDENCE BUT NOT AS A STRICT DOCUMENT. WE WANT THE CODE TO BE CLEAN AND EASY TO UNDERSTAND. ALL FILES SHOULD BE SIMPLEMENT, AND NOT OVERCOMPLICATED. PRIORITIZE MAKING A NEW FILE INSTEAD OF ONE LONG FILE THATS OVER 1000 LINES.

## Current State Analysis

### Database Schema
- **Meetings Table**: `meetingsTable` in `fireflies-schema.ts` contains meeting data with `participantEmails` field (array of email strings)
- **Users Table**: `usersTable` in `user-schema.ts` contains platform users with email addresses
- **Cal Bookings Table**: `calBookingsTable` for Cal.com integration (separate system)

### Current Data Flow
1. **Fireflies Integration**: Meetings come through Fireflies webhook → stored in `meetings` table
2. **Cal.com Integration**: Bookings processed through Cal service → stored in `cal_bookings` table
3. **No Current Assignment**: No mechanism to link meetings to platform users

## Problem Statement

Meetings contain participant emails in the format:
```json
["stephanytln@gmail.com","alec@heysquib.com","greg@deepflows.ai"]
```

**Requirements:**
1. Auto-assign meetings to users when participant email matches a registered user
2. Filter out internal emails (@heysquib.com, @squiblabs.ai) 
3. Handle pending assignments for manual review
4. Support individual user analytics and reporting

## Solution Architecture

### 1. Database Schema Changes

#### Meeting Assignment Table
```typescript
// packages/db/src/schema/crm/meeting-assignment-schema.ts
export const meetingAssignmentsTable = pgTable("meeting_assignments", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  meetingId: uuid("meeting_id")
    .references(() => meetingsTable.id, { onDelete: "cascade" })
    .notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" }), // null for pending assignments
  status: assignmentStatusEnum("status").notNull().default("pending"), // 'pending', 'assigned', 'dismissed'
  assignmentType: assignmentTypeEnum("assignment_type"), // 'auto', 'manual' - null for pending
  candidateEmails: text("candidate_emails").array(), // for pending assignments
  assignedAt: timestamp("assigned_at"), // when status changed to 'assigned'
  assignedBy: uuid("assigned_by").references(() => usersTable.id), // null for auto-assignments
  reviewedAt: timestamp("reviewed_at"), // when status changed from 'pending'
  reviewedBy: uuid("reviewed_by").references(() => usersTable.id),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const assignmentStatusEnum = pgEnum("assignment_status", ["pending", "assigned", "dismissed"]);
export const assignmentTypeEnum = pgEnum("assignment_type", ["auto", "manual"]);
```

### 2. Core Service Implementation

#### Meeting Assignment Service
```typescript
// express-api/src/crm/meeting-assignment/meeting-assignment-service.ts
export class MeetingAssignmentService {
  // Auto-process new meetings for assignment
  async processNewMeeting(meetingId: string): Promise<ProcessingResult>
  
  // Auto-assign meetings to users based on email matches
  async autoAssignMeeting(meetingId: string): Promise<AssignmentResult[]>
  
  // Filter internal emails from participant list
  private filterInternalEmails(emails: string[]): string[]
  
  // Find users by email addresses
  private findUsersByEmails(emails: string[]): Promise<User[]>
  
  // Create pending assignment for manual review
  async createPendingAssignment(meetingId: string, candidateEmails: string[]): Promise<Assignment>
  
  // Manual assignment operations
  async assignMeetingToUser(assignmentId: string, userId: string, assignedBy: string): Promise<Assignment>
  async dismissAssignment(assignmentId: string, reviewedBy: string, notes?: string): Promise<void>
  
  // Query operations
  async getPendingAssignments(): Promise<Assignment[]>
  async getUnassignedMeetings(): Promise<Meeting[]>
}
```

### 3. Processing Logic

#### Auto-Assignment Flow
```typescript
async autoAssignMeeting(meetingId: string) {
  // 1. Get meeting and participant emails
  const meeting = await getMeeting(meetingId);
  const participantEmails = meeting.participantEmails;
  
  // 2. Filter out internal emails
  const externalEmails = this.filterInternalEmails(participantEmails);
  
  // 3. Find matching users
  const matchingUsers = await this.findUsersByEmails(externalEmails);
  
  // 4. Auto-assign to found users
  const assignments = [];
  for (const user of matchingUsers) {
    const assignment = await db.insert(meetingAssignmentsTable).values({
      meetingId,
      userId: user.id,
      status: 'assigned',
      assignmentType: 'auto',
      assignedAt: new Date(),
    }).returning();
    assignments.push(assignment[0]);
  }
  
  // 5. Create pending assignment if unmatched emails remain
  const unmatchedEmails = externalEmails.filter(email => 
    !matchingUsers.some(user => user.email === email)
  );
  
  if (unmatchedEmails.length > 0) {
    await this.createPendingAssignment(meetingId, unmatchedEmails);
  }
  
  return assignments;
}
```

#### Email Filtering Logic
```typescript
private filterInternalEmails(emails: string[]): string[] {
  const internalDomains = ['@heysquib.com', '@squiblabs.ai'];
  
  return emails.filter(email => {
    return !internalDomains.some(domain => email.toLowerCase().includes(domain));
  });
}
```

### 4. Integration Points

#### Fireflies Webhook Integration
```typescript
// Modify fireflies-service.ts
async processWebhookNotification(webhookPayload: FirefliesWebhookPayload) {
  const meetingData = await this.fetchMeetingData(webhookPayload.meetingId);
  
  if (meetingData) {
    // Store meeting (existing logic)
    const meeting = await this.storeMeeting(meetingData);
    
    // NEW: Process for assignment
    await this.meetingAssignmentService.processNewMeeting(meeting.id);
  }
  
  return meetingData;
}
```

#### Background Processing
```typescript
// Add scheduled job for processing pending assignments
// express-api/src/crm/meeting-assignment/assignment-scheduler.ts
export class AssignmentScheduler {
  // Run every hour to process new meetings and retry failed assignments
  async processAssignmentQueue() {
    const unassignedMeetings = await this.assignmentService.getUnassignedMeetings();
    
    for (const meeting of unassignedMeetings) {
      await this.assignmentService.autoAssignMeeting(meeting.id);
    }
  }
}
```

### 5. API Endpoints

#### Admin Management APIs
```typescript
// express-api/src/crm/meeting-assignment/assignment-router.ts

// GET /api/admin/meeting-assignments/pending
// - List all assignments with status='pending' for manual review

// POST /api/admin/meeting-assignments/assign
// - Update pending assignment to assigned status
// Body: { assignmentId, userId, notes? }

// POST /api/admin/meeting-assignments/dismiss
// - Update assignment status to 'dismissed'
// Body: { assignmentId, notes? }

// GET /api/admin/meeting-assignments/stats
// - Assignment statistics by status (pending, assigned, dismissed)

// POST /api/admin/meeting-assignments/bulk-process
// - Trigger bulk processing of unassigned meetings
```

#### User Analytics APIs
```typescript
// GET /api/users/:userId/meetings
// - Get all meetings assigned to user
// - Supports filtering by date range, meeting type

// GET /api/users/:userId/meeting-stats
// - Meeting statistics for user
// - Total meetings, time spent, frequency metrics
```

### 6. Frontend Implementation

#### Admin Dashboard Components
```typescript
// frontend/features/admin/meeting-assignments/

// components/assignments-table.tsx
// - Table showing all assignments with status filter
// - Actions: Assign to user (for pending), Dismiss
// - Columns: Meeting, Status, Candidate Emails, Actions

// components/assignment-stats-widget.tsx
// - Overview stats by status: pending, assigned (auto/manual), dismissed

// components/user-meeting-selector.tsx
// - User picker for manual assignment

// pages/meeting-assignments.tsx
// - Main admin page for managing assignments
```

#### User Analytics Dashboard
```typescript
// frontend/features/user/meeting-analytics/

// components/user-meeting-timeline.tsx
// - Timeline view of user's meetings

// components/meeting-participation-charts.tsx
// - Charts showing meeting participation over time

// components/meeting-insights.tsx
// - Analytics insights (frequency, duration, etc.)
```

### 7. Data Migration Strategy

#### Historical Data Processing (Using Upserts)
```typescript
// scripts/migrate-meeting-assignments.ts
export async function migrateMeetingAssignments() {
  // Single bulk upsert query for all unassigned meetings
  const result = await db.execute(sql`
    WITH unassigned_meetings AS (
      SELECT m.id, m.participant_emails
      FROM meetings m
      LEFT JOIN meeting_assignments ma ON m.id = ma.meeting_id
      WHERE ma.id IS NULL
    ),
    filtered_participants AS (
      SELECT 
        um.id as meeting_id,
        array_agg(email) FILTER (
          WHERE email NOT LIKE '%@heysquib.com' 
          AND email NOT LIKE '%@squiblabs.ai'
        ) as external_emails
      FROM unassigned_meetings um,
      unnest(um.participant_emails) as email
      GROUP BY um.id
    ),
    user_matches AS (
      SELECT 
        fp.meeting_id,
        u.id as user_id,
        array_remove(fp.external_emails, u.email) as remaining_emails
      FROM filtered_participants fp
      LEFT JOIN users u ON u.email = ANY(fp.external_emails)
    )
    INSERT INTO meeting_assignments (meeting_id, user_id, status, assignment_type, candidate_emails, assigned_at)
    SELECT 
      meeting_id,
      user_id,
      CASE WHEN user_id IS NOT NULL THEN 'assigned' ELSE 'pending' END as status,
      CASE WHEN user_id IS NOT NULL THEN 'auto' ELSE NULL END as assignment_type,
      CASE WHEN user_id IS NULL THEN external_emails ELSE NULL END as candidate_emails,
      CASE WHEN user_id IS NOT NULL THEN NOW() ELSE NULL END as assigned_at
    FROM user_matches
    ON CONFLICT (meeting_id, user_id) DO NOTHING
    RETURNING *
  `);
  
  console.log(`Migrated ${result.rowCount} meeting assignments`);
}
```

## Implementation Timeline

### Phase 1: Core Infrastructure (Week 1)
- [ ] Database schema changes
- [ ] Meeting assignment service implementation
- [ ] Basic auto-assignment logic
- [ ] Integration with Fireflies webhook

### Phase 2: Admin Management (Week 2)
- [ ] Pending assignments management
- [ ] Manual assignment functionality
- [ ] Admin API endpoints
- [ ] Admin dashboard components

### Phase 3: User Analytics (Week 3)
- [ ] User meeting analytics APIs
- [ ] User dashboard components
- [ ] Meeting insights and reporting
- [ ] Historical data migration

### Phase 4: Optimization & Testing (Week 4)
- [ ] Background processing optimization
- [ ] Performance testing with large datasets
- [ ] Edge case handling
- [ ] Documentation and monitoring

## Technical Considerations

### Performance
- **Batch Processing**: Process assignments in batches to avoid overwhelming the system
- **Indexing**: Add database indexes on frequently queried fields (user emails, meeting dates)
- **Caching**: Cache user email lookups to reduce database queries

### Scalability
- **Queue System**: Consider Redis-based queue for high-volume assignment processing
- **Async Processing**: All assignment operations should be asynchronous
- **Rate Limiting**: Implement rate limiting for manual assignment operations

### Data Integrity
- **Duplicate Prevention**: Unique constraint on (meetingId, userId) where userId is not null
- **Status Transitions**: Enforce valid status transitions (pending → assigned/dismissed)
- **Transaction Safety**: Use database transactions for all state changes
- **Audit Trail**: Track all status changes with timestamps and reviewer information

### Monitoring
- **Assignment Metrics**: Track auto-assignment success rates
- **Processing Times**: Monitor assignment processing performance
- **Error Tracking**: Log and alert on assignment failures
- **Audit Trail**: Maintain complete audit trail of all assignment operations

## Security Considerations

- **Access Control**: Only admin users can perform manual assignments
- **Data Privacy**: Ensure participant emails are handled according to privacy policies
- **Rate Limiting**: Prevent abuse of manual assignment endpoints
- **Input Validation**: Validate all user inputs for assignment operations

## Success Metrics

- **Auto-Assignment Rate**: % of meetings automatically assigned vs requiring manual review
- **Processing Speed**: Time from meeting ingestion to assignment completion
- **User Engagement**: Usage of individual meeting analytics features
- **Data Quality**: Accuracy of email matching and assignment

## Conclusion

This implementation provides a robust foundation for meeting assignment while maintaining flexibility for future enhancements. The phased approach ensures core functionality is delivered quickly while allowing for iterative improvements based on user feedback and system performance.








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