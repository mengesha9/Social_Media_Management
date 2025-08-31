# Contact Merging Solution for Squib CRM

## Problem Statement

Squib currently has multiple contact touchpoints that create separate contact records:

1. **Pre-conversion contacts**: Created from Fireflies meeting data, phone calls, and external interactions (stored in `crmContactsTable`)
2. **Platform users**: Contacts who sign up on the platform (stored in `usersTable` with auth integration)
3. **Inbound contacts**: Form submissions and inquiries (stored in `inboundContactTable`)

**Challenge**: The same person may exist across multiple tables with different email addresses, making it impossible to see their complete journey from pre-conversion activities to platform user.

**Example**: 
- John Doe uses `john@personalmail.com` for phone calls/Fireflies meetings
- Later signs up on platform with `john.doe@company.com`
- Currently these appear as two separate contacts with no connection

## Current Architecture Analysis

### ✅ EXISTING Infrastructure (Already Built)

#### Contact Tables
- **`crmContactsTable`** (`packages/db/src/schema/crm/crm-schema.ts`): HubSpot-synced contacts with meeting history, lifecycle stages
- **`usersTable`** (`packages/db/src/schema/user/user-schema.ts`): Platform users with authentication, subscription data
- **`inboundContactTable`** (`packages/db/src/schema/tracking/inbound-contact-schema.ts`): Contact form submissions
- **`meetingsTable`** (`packages/db/src/schema/admin-dashboard/fireflies-schema.ts`): Fireflies meeting data with participant emails

#### Existing Search & Query Infrastructure
- **Contact Search API**: `frontend/fetches/crm/getCRMContacts.ts` with filtering, pagination, sorting
- **Cross-Table Queries**: `express-api/src/crm/meeting-assignment/meeting-assignment-service.ts` already does email-based matching across users and CRM contacts
- **Search UI Component**: `frontend/features/admin/crm/components/filters/contact-filter.tsx` with real-time search and selection

#### Existing Admin Infrastructure
- **CRM Router**: `express-api/src/crm/crm-router.ts` with comprehensive endpoints
- **Admin Authorization**: `frontend/app/api/admin/crm/dashboard/route.ts` with auth checks
- **Admin CRM Interface**: `frontend/features/admin/crm/crm-panel-client.tsx`

#### Existing Relationship Pattern
- **Meeting Assignments Table**: `packages/db/src/schema/crm/meeting-assignment-schema.ts` already implements user↔contact linking pattern with audit trails

### Key Relationships
- `crmContactsTable` ↔ `crmActivitiesTable` (1:many)
- `crmContactsTable` ↔ `crmCompaniesTable` (many:1)
- `usersTable` ↔ Auth schema (1:1)
- **`meetingAssignmentsTable` ↔ `usersTable` + `crmContactsTable`** (relationship table pattern already exists)
- ❌ **Missing**: Cross-contact-type linking table

## Proposed Solution: Manual Contact Linking System

### 1. 🆕 NEW: Contact Links Schema (based on existing patterns)

```typescript
// 📍 NEW FILE: packages/db/src/schema/crm/contact-links-schema.ts
// ✅ TEMPLATE: Copy structure from meeting-assignment-schema.ts

import { pgTable, text, timestamp, uuid, pgEnum, unique } from "drizzle-orm/pg-core";

// ✅ REUSE: Same enum pattern as existing schemas
export const contactTypeEnum = pgEnum("contact_type", ["crm", "user", "inbound"]);

// ✅ TEMPLATE: Based on meetingAssignmentsTable structure
export const contactLinksTable = pgTable("contact_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  primaryContactType: contactTypeEnum("primary_contact_type").notNull(),
  primaryContactId: uuid("primary_contact_id").notNull(),
  linkedContactType: contactTypeEnum("linked_contact_type").notNull(),
  linkedContactId: uuid("linked_contact_id").notNull(),
  
  // ✅ REUSE: Same audit trail pattern as meeting assignments
  createdAt: timestamp("created_at").notNull().defaultNow(),
  createdBy: uuid("created_by").notNull().references(() => usersTable.id),
  notes: text("notes"),
}, (table) => ({
  // ✅ REUSE: Same unique constraint pattern as existing tables
  uniqueLink: unique().on(
    table.primaryContactType, 
    table.primaryContactId, 
    table.linkedContactType, 
    table.linkedContactId
  ),
}));

// ✅ DECISION: No indexes needed (same rationale as meeting assignments)
```

**Implementation Notes**:
- ✅ **Follow existing pattern**: Copy `meetingAssignmentsTable` structure exactly
- ✅ **Reuse imports**: Same Drizzle imports as existing schemas
- ✅ **Naming convention**: Follow existing table naming patterns
- ✅ **Export location**: Add to existing `packages/db/src/index.ts` exports

### 2. Manual Contact Linking Service

```typescript
interface ContactLinkingService {
  // Search across all contact types
  searchContacts(query: string): Promise<SearchResult[]>
  
  // Manual link operation
  linkContacts(
    primaryContact: { type: string, id: string },
    contactsToLink: { type: string, id: string }[],
    adminUserId: string,
    notes?: string
  ): Promise<void>
  
  // Get unified contact view
  getLinkedContactGroup(contactType: string, contactId: string): Promise<UnifiedContactGroup>
  
  // Remove link
  unlinkContacts(linkId: string, adminUserId: string): Promise<void>
}
```

### 3. Manual Linking Workflow

**No Automation**: All contact linking is done manually by admin users through the UI.

**Search & Select Process**:
1. Admin searches for contacts across all systems
2. Selects primary contact and contacts to link
3. Adds notes explaining the relationship
4. Creates links with full audit trail

**Link Management**:
```typescript
// Example: Link CRM contact to platform user
async function linkContacts(
  primaryContact: { type: 'crm', id: 'crm-uuid' },
  contactsToLink: [{ type: 'user', id: 'user-uuid' }],
  adminUserId: 'admin-uuid',
  notes: 'Same person, different emails - confirmed via phone call'
): Promise<void> {
  // Creates entry in contact_links table
  // No automatic matching or suggestions
}
```

## Implementation Plan: What's New vs What Exists

### 🆕 NEW Components to Build

#### Phase 1: Database & Backend API
1. **🆕 Contact Links Schema**: Create `packages/db/src/schema/crm/contact-links-schema.ts` 
   - **Pattern**: Follow existing `meeting-assignment-schema.ts` structure
2. **🔄 Extend CRM Router**: Add contact linking endpoints to existing `express-api/src/crm/crm-router.ts`
3. **🔄 Extend Search Service**: Modify existing `frontend/fetches/crm/getCRMContacts.ts` to include users + inbound contacts
4. **🆕 Contact Linking Service**: New service using existing cross-table query patterns from `meeting-assignment-service.ts`

#### Phase 2: Admin Interface
1. **🔄 Extend Contact Search**: Modify existing `contact-filter.tsx` component to support multi-table search
2. **🆕 Link Management Modal**: New UI component for creating/removing links
3. **🆕 Unified Contact View**: New page showing all linked contact data

#### Phase 3: Integration & Polish
1. **🆕 Link History UI**: New component showing audit trail
2. **🔄 Extend Validation**: Add to existing validation patterns
3. **🔄 Extend Tests**: Add to existing test suites

### ✅ EXISTING Components to Reuse

#### Database Patterns
- **Relationship Table Pattern**: Copy from `meetingAssignmentsTable` structure
- **Enum Definitions**: Follow existing `assignmentStatusEnum` pattern
- **Unique Constraints**: Use existing patterns
- **Audit Trail Fields**: Copy from existing tables

#### API Infrastructure
- **Router Structure**: Extend existing `/crm` routes
- **Error Handling**: Use existing patterns from CRM router
- **Response Formatting**: Follow existing CRM endpoint patterns
- **Authorization**: Use existing admin auth patterns

#### Search & Query Infrastructure
- **Search Functions**: Extend existing `getCRMContacts.ts`
- **Cross-Table Queries**: Reuse patterns from `meeting-assignment-service.ts`
- **Pagination/Filtering**: Use existing infrastructure
- **Database Connections**: Use existing `@squib/db`

#### Frontend Components
- **Search UI**: Extend existing `contact-filter.tsx`
- **Admin Layout**: Use existing admin CRM layout
- **Loading States**: Use existing patterns
- **Error Handling**: Use existing error boundaries

## Technical Implementation Details

### 1. 🔄 EXTEND Existing Search Functions
```typescript
// 🔄 MODIFY: frontend/fetches/crm/getCRMContacts.ts
// Add new function to existing file instead of creating new one

export async function searchAllContactTypes(query: string): Promise<SearchResult[]> {
  const [crmContacts, users, inboundContacts] = await Promise.all([
    // ✅ REUSE: Existing CRM search function
    getCRMContacts({ search: query }),
    
    // 🆕 NEW: Add user search using same pattern
    searchUsers(query), 
    
    // 🆕 NEW: Add inbound search using same pattern  
    searchInboundContacts(query)
  ]);
  
  return [
    ...crmContacts.map(c => ({ type: 'crm', id: c.id, display: c.email, name: `${c.firstName} ${c.lastName}` })),
    ...users.map(u => ({ type: 'user', id: u.id, display: u.email, name: u.fullName })),
    ...inboundContacts.map(i => ({ type: 'inbound', id: i.id, display: i.email, name: i.name }))
  ];
}

// 🆕 NEW: Contact linking service (follow existing meeting assignment patterns)
// 📍 LOCATION: express-api/src/crm/contact-linking/contact-linking-service.ts

async function linkContacts(
  primaryContact: { type: string, id: string },
  contactsToLink: { type: string, id: string }[],
  adminUserId: string,
  notes?: string
): Promise<void> {
  // ✅ REUSE: Same pattern as meeting-assignment-service.ts
  const links = contactsToLink.map(contact => ({
    primaryContactType: primaryContact.type,
    primaryContactId: primaryContact.id,
    linkedContactType: contact.type,
    linkedContactId: contact.id,
    createdBy: adminUserId,
    notes
  }));
  
  // ✅ REUSE: Same Drizzle patterns as existing services
  await db.insert(contactLinksTable).values(links);
}
```

### 2. 🆕 NEW: Unified Contact View (using existing query patterns)
```typescript
// 📍 LOCATION: express-api/src/crm/contact-linking/contact-linking-service.ts
// ✅ REUSE: Same query patterns as meeting-assignment-service.ts

async function getLinkedContactGroup(contactType: string, contactId: string) {
  // ✅ REUSE: Same Drizzle query patterns from existing services
  const links = await db.select()
    .from(contactLinksTable)
    .where(
      or(
        and(eq(contactLinksTable.primaryContactType, contactType), eq(contactLinksTable.primaryContactId, contactId)),
        and(eq(contactLinksTable.linkedContactType, contactType), eq(contactLinksTable.linkedContactId, contactId))
      )
    );

  // ✅ REUSE: Same Set-based collection pattern as meeting assignments
  const allContactIds = new Set();
  links.forEach(link => {
    allContactIds.add(`${link.primaryContactType}:${link.primaryContactId}`);
    allContactIds.add(`${link.linkedContactType}:${link.linkedContactId}`);
  });

  // 🆕 NEW: Fetch contact data using existing query infrastructure
  const contactData = await fetchContactsByIds(Array.from(allContactIds));
  
  return {
    linkedContacts: contactData,
    linkHistory: links,
    // ✅ REUSE: Same activity aggregation patterns as existing CRM
    totalActivities: await getActivitiesForContactGroup(allContactIds)
  };
}

interface UnifiedContactGroup {
  linkedContacts: {
    crmContacts: CrmContact[];
    platformUsers: User[];
    inboundContacts: InboundContact[];
  };
  linkHistory: ContactLink[];
  totalActivities: Activity[];
}
```

### 3. No Database Modifications Needed

**Existing tables remain unchanged**: The `contact_links` table creates relationships without modifying existing schemas.

**Benefits**:
- Zero risk to existing data
- No migration of existing records needed
- Existing APIs continue to work unchanged
- Links are purely additive

## Technical Implementation

### Database Setup
- **ORM**: Using Drizzle ORM (existing standard in `@squib/db`)
- **Database**: Supabase PostgreSQL (existing infrastructure)
- **Schema Location**: `packages/db/src/schema/crm/contact-links-schema.ts`

### 🔄 EXTEND Existing API Routes

**📍 LOCATION**: `express-api/src/crm/crm-router.ts` (extend existing file)

```typescript
// ✅ EXISTING: /crm router infrastructure already exists
// 🆕 NEW: Add these endpoints to existing router

// 🔄 EXTEND: Existing search functionality
GET /crm/contacts/search?q=john
// ✅ REUSE: Same auth middleware, error handling, response formatting

// 🆕 NEW: Unified contact view endpoint
GET /crm/contacts/{type}/{id}/linked
// ✅ REUSE: Same parameter validation patterns as existing endpoints

// 🆕 NEW: Manual linking endpoint
POST /crm/contacts/link
{
  "primary": { "type": "crm", "id": "uuid" },
  "toLink": [{ "type": "user", "id": "uuid" }],
  "notes": "Same person, different emails"
}
// ✅ REUSE: Same request validation, auth checks, error handling as existing POST endpoints

// 🆕 NEW: Unlink endpoint
DELETE /crm/contacts/link/{linkId}
// ✅ REUSE: Same deletion patterns as existing DELETE endpoints

// 🆕 NEW: Link history endpoint
GET /crm/contacts/links/history
// ✅ REUSE: Same pagination, filtering patterns as existing GET endpoints
```

**Implementation Notes**:
- ✅ **Auth middleware**: Use existing admin auth from current CRM routes
- ✅ **Error handling**: Follow existing patterns in `crm-router.ts`
- ✅ **Response formatting**: Use existing success/error response structure
- ✅ **Route mounting**: Add to existing router file, no new router needed

## Data Migration Strategy

### No Migration Required

**Zero Migration Risk**: The `contact_links` table is purely additive and doesn't require migrating existing data.

**Process**:
1. Deploy new table and APIs
2. Admins begin manually linking contacts as needed
3. Existing systems continue to work unchanged
4. Links are created on-demand when admins identify duplicates

**Benefits**:
- No downtime
- No risk of data corruption
- Gradual rollout
- Easy to rollback (just drop the table)

## Simple Admin UI Flow

**1. Contact Search Page**
- Search box that queries all contact types
- Results show: `[CRM] john@personal.com - John Doe` 
- Click contact → opens linking interface

**2. Link Management Modal**
- Shows selected contact at top
- Search box to find contacts to link
- "Add Link" button for each search result
- List of currently linked contacts with "Remove Link" option

**3. Unified Contact View**
- Single page showing all linked contact data
- Timeline of all activities across linked contacts  
- Link history with admin notes

## Security & Privacy Considerations

1. **Data Protection**: All link operations logged for audit compliance
2. **Access Control**: Only admin users can perform manual links
3. **Consent Management**: Respect user preferences for data linking
4. **GDPR Compliance**: Maintain right to be forgotten across linked records

## Monitoring & Analytics

### Key Metrics
- **Links Created**: Number of contact links created by admins
- **Admin Usage**: Which admins are actively linking contacts
- **Contact Coverage**: % of contacts that have been linked
- **Journey Completion**: % of contacts with complete pre→post conversion tracking

### Alerting
- Unusual link creation patterns
- Data inconsistencies between linked records
- Performance issues with search queries

## Benefits of Manual-Only Approach

1. **No False Positives**: You control exactly what gets linked
2. **Simple Logic**: No complex matching algorithms 
3. **Immediate Value**: Start linking contacts day one
4. **Audit Trail**: Every link has admin user + notes
5. **Reversible**: Easy to unlink if mistakes happen
6. **Zero Risk**: No automated changes to existing data

## Additional Benefits

1. **Complete Customer Journey**: See full timeline from first touch to conversion
2. **Improved Analytics**: Better attribution and lifecycle tracking
3. **Reduced Duplicate Work**: Eliminate redundant outreach to same person
4. **Better Personalization**: Use all available contact data for interactions
5. **Scalable Architecture**: Handles growing contact volume efficiently

## Rollback Plan

1. **Feature Flags**: Toggle linking functionality on/off
2. **Data Backup**: Links table can be dropped without affecting existing data
3. **Rollback Scripts**: Remove links if needed
4. **Zero Impact**: Existing systems unaffected by rollback

## Future Enhancements

1. **Smart Search**: Better search across contact fields
2. **Bulk Linking**: Link multiple contacts at once
3. **Link Suggestions**: Optional AI suggestions (still manually approved)
4. **Advanced Analytics**: Cohort analysis across linked contact journeys

---

## Development Summary

### 🆕 NEW Components (20% of work)
- Contact links schema (1 new file)
- Contact linking service (1 new file) 
- Link management modal (1 new React component)
- Unified contact view page (1 new React page)

### 🔄 EXTEND Existing (80% of work)
- Add 5 endpoints to existing CRM router
- Extend existing search function in getCRMContacts.ts
- Modify existing contact-filter.tsx component
- Add to existing admin CRM interface
