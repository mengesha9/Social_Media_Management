# Twitter Fetching Optimization Plan

## Objective
Update the Twitter fetching logic to:
1. Limit API usage to **10 posts every 2 hours** per agent.
2. Prioritize using cached timeline data from the **Timeline Pool** to reduce API calls.

## Current Implementation Analysis
- **Frequency**: Currently fetches every 1 hour (`FETCH_INTERVAL_MS`).
- **Volume**: Fetches 4 tweets per call (`MAX_TWEETS_PER_FETCH`).
- **Pool Usage**: Only uses pooled data if "hot refresh" cooldown is active or during error backoff.
- **Pool Retention**: Pooled data expires after 15 minutes (`TimelinePoolManager`).

## Proposed Changes

### 1. Update Fetch Configuration
**File:** `sigma-engine/src/platforms/twitter/fetch.ts`

- **Interval**: Change `FETCH_INTERVAL_MS` from `60 * 60 * 1000` (1 hour) to `2 * 60 * 60 * 1000` (2 hours).
- **Batch Size**: Change `MAX_TWEETS_PER_FETCH` from `4` to `10`.

```typescript
// sigma-engine/src/platforms/twitter/fetch.ts
private readonly FETCH_INTERVAL_MS = 2 * 60 * 60 * 1000 // 2 hours
private readonly MAX_TWEETS_PER_FETCH = 10
```

### 2. Extend Pool Data Lifecycle
**File:** `sigma-engine/src/utils/TimelinePoolManager.ts`

- **Expiration**: Increase the `expiresAt` time for stored timeline data. Currently hardcoded to 15 minutes. Increase to **2 hours** (120 minutes) to align with the new fetch interval and allow broader sharing.

```typescript
// sigma-engine/src/utils/TimelinePoolManager.ts
// In storeTimelineData method:
const expiresAt = new Date(Date.now() + 120 * 60 * 1000) // 2 hours
```

### 3. Prioritize Pool in Fetch Logic
**File:** `sigma-engine/src/platforms/twitter/fetch.ts`

- **Logic Flow**: Modify `fetchTimelines` to attempt retrieving data from the pool *before* checking for cooldowns or making API calls.
- **Implementation**:
  1. Call `tryUsePooledData` at the beginning of `fetchTimelines`.
  2. If pooled data is found and successfully processed, **return early** to skip the API call.
  3. Increase the `maxAgeMinutes` parameter in `tryUsePooledData` call to match the new pool retention (e.g., 120 minutes).

```typescript
// sigma-engine/src/platforms/twitter/fetch.ts

private async fetchTimelines(): Promise<void> {
    logger.info("📥 Starting timeline fetch cycle...")

    // 1. Try to use pooled data FIRST
    // Use a larger window (e.g. 115 mins) to find valid data from other agents
    const usedPoolData = await this.tryUsePooledData(115); 
    if (usedPoolData) {
        logger.info("✅ Used pooled data, skipping API fetch.");
        return;
    }

    // 2. Proceed with existing checks (hot refresh, cooldowns)
    // ...
    
    // 3. Perform API fetch if no pool data found
    // ...
}
```

- **Helper Update**: Update `tryUsePooledData` to return a boolean indicating success, so `fetchTimelines` knows whether to proceed. Currently it returns `Promise<void>`.

### 4. Verification Steps
1. **Restart Service**: Apply changes and restart `sigma-engine`.
2. **Check Logs**:
   - Verify `Timeline fetch interval` log shows ~120 minutes.
   - Watch for "Using pooled home timeline data" logs.
   - Verify that API calls are not made when pool data is used.
   - Verify that when API calls *are* made, they fetch up to 10 tweets.

## Implementation Steps
1. Modify `sigma-engine/src/utils/TimelinePoolManager.ts` to increase expiration time.
2. Modify `sigma-engine/src/platforms/twitter/fetch.ts` to update constants.
3. Modify `sigma-engine/src/platforms/twitter/fetch.ts` to refactor `fetchTimelines` and `tryUsePooledData`.

