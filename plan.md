# Plan: Agent Start with Credential Selection

## Context
Currently, the "Start" button for an agent is disabled (with a tooltip) if the agent has no linked credentials. Users must navigate to settings to link an account.
The goal is to allow users to select an available matching credential directly from the "Start" button dropdown if one isn't already assigned.

## Components to Modify

### 1. `frontend/features/agent/start-stop-button.tsx`
This is the core component to update.

**Current Behavior:**
- Checks `!agent.credentials`.
- If true, renders a disabled button with a `Tooltip` linking to settings.

**New Behavior:**
- Accept a new optional prop: `availableCredentials: Credential[]`.
- Inside the component, if `!agent.credentials`:
  - Filter `availableCredentials` for those matching `agent.client`.
  - **If matching credentials exist:**
    - Render a `DropdownMenu` (or `Popover`) instead of the disabled button.
    - Trigger: Looks like the standard "Start" button (Purple/Primary).
    - Menu Content: List of available credentials (e.g., `@username` for Twitter, Name for LinkedIn).
    - **Action on Select:**
      1.  Set state to `starting` / `loading`.
      2.  Call Server Action `updateAgentCredentials(agent.id, credentialId)`.
      3.  On success, call `handleStartAgent(agent.id)`.
      4.  Handle errors (toast).
  - **If NO matching credentials:**
    - Retain existing behavior (Tooltip with link to settings).

### 2. `frontend/features/agent/agent-card/agent-card.tsx`
This component renders the `StartStopButton` on the main dashboard.

**Changes:**
- The `AgencyBucketPopover` (default export) already receives `user` with `withCredentials: true`.
- Pass `availableCredentials={user.credentials}` to the `<StartStopButton />` component.
- Do this for both the main button and the one inside the dropdown menu (`dropdownButtons={true}`).

### 3. Other Usages (Optional/Best Effort)
- Update other usages of `StartStopButton` (e.g., `credentials-settings.tsx`, `analytics-header.tsx`) to pass `availableCredentials` if the data is readily available in their context.

## Data Flow & Server Actions
- **Server Action:** `frontend/mutations/credentials/updateAgentCredentials.ts` already exists and handles the linking logic securely. We will reuse this.
- **Fetching:** No new fetching logic is strictly required inside the components if we pass the data down from the page/parent components that already fetch `user` with credentials.

## UI/UX Details
- **Visuals:** The button should look identical to the "Start" button.
- **Interaction:**
  - Click "Start".
  - If multiple accounts (or one unassigned account): Dropdown appears.
  - User clicks an account.
  - Button shows loading spinner.
  - Agent gets linked and starts.
- **Constraint:** "Force user to select one". This is satisfied because the user cannot start the agent without clicking an item in the dropdown, effectively linking it first.

## Questions/Clarifications
- **Single Account:** If the user has *only one* matching account, should we still show the dropdown to confirm, or auto-assign and start?
  - *Assumption based on "force user to select one":* Show the dropdown (with one item) to be explicit.
- **Analytics Page:** Should this feature also work on the Analytics page header?
  - *Recommendation:* Yes, but requires ensuring credentials are fetched on that page layout.

## Implementation Steps
1.  Modify `StartStopButton` props interface.
2.  Implement the `DropdownMenu` logic within `StartStopButton`.
3.  Integrate `updateAgentCredentials` mutation.
4.  Update `AgentCard` to pass the credentials.

