# Slack Connect Integration Plan for Squib Platform

## Executive Summary

This document outlines a focused plan for integrating Slack Connect invitation functionality into the Squib platform. The integration enables users to initiate a flow where they can provide contact information (email address, Slack ID, etc.) to receive an invitation to join the Squib Slack workspace via Slack Connect.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Core Feature](#core-feature)
3. [Database Schema Design](#database-schema-design)
4. [API Architecture](#api-architecture)
5. [Frontend Implementation](#frontend-implementation)
6. [Security & Permissions](#security--permissions)
7. [Implementation Timeline](#implementation-timeline)
8. [Technical Specifications](#technical-specifications)

## Architecture Overview

### Integration Points

The Slack Connect invitation flow will be implemented across the Squib architecture:

```
┌─────────────────────┐
│   Frontend (Next.js) │
│  - Invitation UI     │
│  - Input Collection  │
└──────────┬──────────┘
           │
┌──────────▼──────────┐
│   Express API       │
│  - Slack Service    │
│  - Invitation API   │
└──────────┬──────────┘
           │
┌──────────▼──────────┐
│   Database Layer    │
│  - Invitation Records│
└─────────────────────┘
```

### Key Components

1. **Slack Service (Express API)**: Core business logic for sending Slack Connect invitations
2. **Database Layer**: Store invitation records for tracking
3. **Frontend Components**: UI for collecting user information and initiating invitations

## Core Feature

### Slack Connect Invitation Flow

**Goal**: Enable users to request an invitation to join the Squib Slack workspace via Slack Connect

**User Flow**:
1. User clicks "Connect via Slack" button
2. Modal/form appears requesting contact information
3. User provides email address or Slack user ID
4. System sends Slack Connect invitation
5. User receives confirmation that invitation was sent
6. Squib team accepts/manages invitations within Slack

## Database Schema Design

### Invitation Records Table

```sql
CREATE TABLE slack_connect_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT,
  slack_user_id TEXT,
  invitation_type TEXT NOT NULL CHECK (invitation_type IN ('email', 'slack_id')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed')) DEFAULT 'pending',
  error_message TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  sent_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_slack_invitations_user_id ON slack_connect_invitations(user_id);
CREATE INDEX idx_slack_invitations_status ON slack_connect_invitations(status);
CREATE INDEX idx_slack_invitations_created_at ON slack_connect_invitations(created_at DESC);
```

### Drizzle Schema

Create file in `packages/db/src/slack-invitation-schema.ts`:

```typescript
import { pgTable, uuid, text, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core"

export const invitationTypeEnum = pgEnum("invitation_type", ["email", "slack_id"])
export const invitationStatusEnum = pgEnum("invitation_status", ["pending", "sent", "failed"])

export const slackConnectInvitationsTable = pgTable("slack_connect_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  email: text("email"),
  slackUserId: text("slack_user_id"),
  invitationType: invitationTypeEnum("invitation_type").notNull(),
  status: invitationStatusEnum("status").notNull().default("pending"),
  errorMessage: text("error_message"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  sentAt: timestamp("sent_at")
})
```

## API Architecture

### Service Structure

```
express-api/src/slack-connect/
├── slack-connect-router.ts      # API endpoints
├── slack-invitation-service.ts  # Invitation logic
└── types/
    └── slack-invitation.ts      # Type definitions
```

### API Endpoints

```typescript
POST   /api/slack-connect/invite     # Send invitation request
GET    /api/slack-connect/status/:id # Check invitation status
```

### Service Implementation

```typescript
// slack-invitation-service.ts
import { WebClient } from '@slack/web-api'
import { z } from 'zod'

const invitationSchema = z.object({
  email: z.string().email().optional(),
  slackUserId: z.string().optional()
}).refine(data => data.email || data.slackUserId, {
  message: "Either email or slackUserId must be provided"
})

export class SlackInvitationService {
  private slackClient: WebClient
  
  constructor(
    private readonly logger: Logger,
    slackToken: string
  ) {
    this.slackClient = new WebClient(slackToken)
  }

  async sendInvitation(userId: string, data: InvitationData): Promise<InvitationResult> {
    try {
      const validated = invitationSchema.parse(data)
      
      // Record invitation in database
      const invitation = await db.insert(slackConnectInvitationsTable).values({
        userId,
        email: validated.email,
        slackUserId: validated.slackUserId,
        invitationType: validated.email ? 'email' : 'slack_id',
        status: 'pending'
      }).returning()
      
      // Send Slack Connect invitation
      const result = await this.slackClient.admin.invitations.list({
        email: validated.email,
        // Additional parameters as needed
      })
      
      // Update invitation status
      await db.update(slackConnectInvitationsTable)
        .set({ 
          status: 'sent',
          sentAt: new Date()
        })
        .where(eq(slackConnectInvitationsTable.id, invitation[0].id))
      
      return { success: true, invitationId: invitation[0].id }
    } catch (error) {
      this.logger.error('Failed to send Slack invitation:', error)
      throw error
    }
  }
}
```

## Frontend Implementation

### Component Structure

```
Frontend/src/components/slack-connect/
├── SlackConnectButton.tsx        # Trigger button
├── SlackInvitationModal.tsx      # Input collection modal
└── SlackInvitationForm.tsx       # Form component
```

### UI Components

#### SlackConnectButton.tsx

```tsx
export function SlackConnectButton() {
  const [isModalOpen, setIsModalOpen] = useState(false)
  
  return (
    <>
      <Button 
        onClick={() => setIsModalOpen(true)}
        variant="outline"
        className="gap-2"
      >
        <SlackIcon className="h-4 w-4" />
        Connect via Slack
      </Button>
      
      <SlackInvitationModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  )
}
```

#### SlackInvitationModal.tsx

```tsx
export function SlackInvitationModal({ isOpen, onClose }: Props) {
  const [isLoading, setIsLoading] = useState(false)
  
  const handleSubmit = async (data: InvitationData) => {
    setIsLoading(true)
    try {
      const response = await fetchWithAuthClient('/api/slack-connect/invite', {
        method: 'POST',
        body: JSON.stringify(data)
      })
      
      if (response.ok) {
        toast.success('Slack invitation sent successfully!')
        onClose()
      }
    } catch (error) {
      toast.error('Failed to send invitation')
    } finally {
      setIsLoading(false)
    }
  }
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect to Squib Slack Workspace</DialogTitle>
          <DialogDescription>
            Enter your email address or Slack user ID to receive an invitation
          </DialogDescription>
        </DialogHeader>
        
        <SlackInvitationForm 
          onSubmit={handleSubmit}
          isLoading={isLoading}
        />
      </DialogContent>
    </Dialog>
  )
}
```

#### SlackInvitationForm.tsx

```tsx
export function SlackInvitationForm({ onSubmit, isLoading }: Props) {
  const [invitationType, setInvitationType] = useState<'email' | 'slack_id'>('email')
  
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <RadioGroup value={invitationType} onValueChange={setInvitationType}>
        <RadioGroupItem value="email" label="Email Address" />
        <RadioGroupItem value="slack_id" label="Slack User ID" />
      </RadioGroup>
      
      {invitationType === 'email' ? (
        <Input
          type="email"
          placeholder="your@email.com"
          required
          name="email"
        />
      ) : (
        <Input
          type="text"
          placeholder="U1234567890"
          required
          name="slackUserId"
        />
      )}
      
      <Button type="submit" loading={isLoading} className="w-full">
        Send Invitation
      </Button>
    </form>
  )
}
```

## Security & Permissions

### OAuth Scopes Required

For sending Slack Connect invitations, the Slack app needs:

```typescript
const REQUIRED_SCOPES = [
  'admin.invitations:write',  // Send invitations
  'admin.invitations:read',   // Check invitation status
]
```

### Security Measures

1. **User Authentication**: Ensure user is authenticated before allowing invitation requests
2. **Rate Limiting**: Limit invitation requests per user (e.g., 5 per day)
3. **Input Validation**: Validate email addresses and Slack user IDs
4. **Audit Logging**: Log all invitation attempts

## Implementation Timeline

### Phase 1: Basic Implementation

**Tasks**:
1. Create database schema and migration
2. Implement Slack invitation service
3. Build API endpoints
4. Create frontend components
5. Add basic error handling

**Deliverables**:
- Working invitation flow
- Database tracking of invitations
- Basic UI for collecting user information

### Phase 2: Polish & Testing

**Tasks**:
1. Add comprehensive error handling
2. Implement rate limiting
3. Add loading states and user feedback
4. Write tests
5. Add logging and monitoring

**Deliverables**:
- Production-ready invitation system
- Complete test coverage
- Monitoring and alerting

## Technical Specifications

### Error Handling

```typescript
// Common error scenarios
export const INVITATION_ERRORS = {
  RATE_LIMIT_EXCEEDED: 'You have exceeded the invitation limit. Please try again later.',
  INVALID_EMAIL: 'Please provide a valid email address.',
  INVALID_SLACK_ID: 'Please provide a valid Slack user ID.',
  INVITATION_FAILED: 'Failed to send invitation. Please try again.',
  ALREADY_INVITED: 'An invitation has already been sent to this address.'
}
```
