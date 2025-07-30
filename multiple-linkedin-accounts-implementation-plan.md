# Multiple LinkedIn Accounts Implementation Plan

## Overview
Currently, the system only supports one LinkedIn account per user. The OAuth callback updates existing LinkedIn credentials instead of creating new ones. This plan outlines the changes needed to support multiple LinkedIn accounts per user, where each account can be assigned to different agents.

## Current State Analysis

### Current Behavior
1. **OAuth Flow**: When a user authenticates with LinkedIn, the callback checks for existing LinkedIn credentials and updates them instead of creating new ones.
2. **Database Schema**: The credentials table supports multiple credentials per user, but the OAuth callback logic prevents this for LinkedIn.
3. **Agent Assignment**: Each credential can be assigned to only one agent at a time (via `agentId` foreign key).
4. **UI**: The UI already supports the concept of multiple credentials and agent assignment.

### Key Code Locations
- OAuth callback: `/frontend/app/api/linkedin/callback/route.ts`
- Credentials UI: `/frontend/features/settings/platforms/credentials-settings.tsx`
- Agent assignment: `/frontend/features/settings/platforms/agent-credential-selector.tsx`
- Database schema: `/packages/db/src/schema/sigma/sigma-schema.ts`

## Implementation Requirements

### 1. Database Considerations
- **No schema changes needed** - The current schema already supports multiple credentials per user
- **Unique constraint**: Need to prevent duplicate LinkedIn accounts (same `linkedinId`) for the same user
- **Data to track**: Each LinkedIn credential needs to store:
  - `linkedinId` (unique identifier from LinkedIn)
  - `name`, `email`, `picture` (for display)
  - OAuth tokens and expiration

### 2. OAuth Flow Modifications

#### 2.1 Differentiate Between Add vs Update
- Add a state parameter to the OAuth URL to indicate intent:
  ```typescript
  const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?
    response_type=code&
    client_id=${clientId}&
    redirect_uri=${encodeURIComponent(redirectUri)}&
    scope=${encodeURIComponent(scope)}&
    state=${encodeURIComponent(JSON.stringify({ action: 'add' | 'update', credentialId?: string }))}`
  ```

#### 2.2 Modify Callback Logic
```typescript
// In /frontend/app/api/linkedin/callback/route.ts
const state = JSON.parse(searchParams.get("state") || "{}");

if (state.action === "update" && state.credentialId) {
  // Update specific credential
  await db.update(credentialsTable)
    .set({ /* updated data */ })
    .where(and(
      eq(credentialsTable.id, state.credentialId),
      eq(credentialsTable.userId, userId)
    ));
} else {
  // Check for duplicate LinkedIn account
  const existingAccount = await db.query.credentialsTable.findFirst({
    where: and(
      eq(credentialsTable.userId, userId),
      eq(credentialsTable.client, "linkedin"),
      sql`data->>'linkedinId' = ${linkedinProfile.sub}`
    )
  });

  if (existingAccount) {
    // Handle duplicate - either update or show error
    return NextResponse.redirect(`${redirectUrl}?error=duplicate_account`);
  }

  // Create new credential
  await db.insert(credentialsTable).values({ /* new credential data */ });
}
```

### 3. UI/UX Changes

#### 3.1 Credentials List Display
- Show all LinkedIn accounts with clear identification:
  - Display name and email for each account
  - Show which agent (if any) is assigned
  - Add visual indicator for expired/expiring tokens

#### 3.2 Add Account Flow
- Keep existing "Add LinkedIn" button
- Add proper error handling for duplicate accounts
- Show success message with the newly added account details

#### 3.3 Update/Re-authenticate Flow
- Add "Re-authenticate" button for each LinkedIn credential
- Pass credential ID in state parameter to update specific account
- Handle expired tokens gracefully

#### 3.4 Agent Assignment
- Current UI already supports this well
- Ensure clear messaging about one-to-one credential-agent relationship

### 4. Force Re-authentication
To address the original request about forcing users through the full OAuth flow:

```typescript
const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?
  response_type=code&
  client_id=${clientId}&
  redirect_uri=${encodeURIComponent(redirectUri)}&
  scope=${encodeURIComponent(scope)}&
  prompt=consent& // Forces consent screen
  state=${encodeURIComponent(JSON.stringify({ action, credentialId }))}`
```

## Implementation Steps

### Phase 1: OAuth Flow Updates
1. Add state parameter to LinkedIn auth URL with action and optional credentialId
2. Modify callback to handle add vs update logic
3. Implement duplicate account detection
4. Add error handling for duplicate accounts

### Phase 2: UI Updates
1. Update credentials list to show all LinkedIn accounts clearly
2. Add re-authenticate button for each credential
3. Implement error messages for duplicate accounts
4. Update success messages to be more specific

### Phase 3: Testing & Edge Cases
1. Test adding multiple LinkedIn accounts
2. Test re-authenticating existing accounts
3. Test duplicate account prevention
4. Test agent assignment/reassignment
5. Test token expiration handling

## Potential Issues & Mitigations

### 1. User Confusion
**Issue**: Users might not understand why they need multiple LinkedIn accounts.
**Mitigation**: Add help text explaining use cases (e.g., managing multiple business profiles, personal vs professional accounts).

### 2. Token Management
**Issue**: Multiple accounts mean multiple tokens to manage and refresh.
**Mitigation**: Implement proper token refresh logic and clear expiration indicators in the UI.

### 3. Agent Assignment Complexity
**Issue**: Users might be confused about which account is assigned to which agent.
**Mitigation**: Clear visual indicators and confirmation dialogs when changing assignments.

### 4. LinkedIn API Limits
**Issue**: Multiple accounts might hit API rate limits faster.
**Mitigation**: Implement proper rate limiting and share limits across accounts for the same user.

## Alternative Approaches Considered

### 1. Multiple Agents per Credential
- **Pros**: Simpler OAuth flow, no duplicate accounts
- **Cons**: Would require significant schema changes, complex agent coordination

### 2. Account Switching
- **Pros**: Similar to how Gmail handles multiple accounts
- **Cons**: More complex implementation, doesn't align with current architecture

## Recommended Approach
Implement the plan as outlined above, starting with Phase 1 (OAuth flow updates) as it provides immediate value. The current architecture already supports most of what's needed; we just need to remove the artificial limitation in the OAuth callback that updates existing credentials instead of creating new ones.

## Code Snippets to Change

### 1. Add prompt parameter to force re-authentication (immediate fix)
```typescript
// In credentials-settings.tsx, line 47
const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&prompt=consent`
```

### 2. Main callback logic change
```typescript
// In /frontend/app/api/linkedin/callback/route.ts
// Remove lines 79-121 that check for existing LinkedIn credentials
// Replace with duplicate detection based on linkedinId
// Always create new credential unless updating specific one
```

This approach maintains backward compatibility while enabling the requested multiple LinkedIn account functionality.