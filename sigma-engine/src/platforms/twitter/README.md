# Twitter Clients Proxy Implementation

This document outlines the standardized proxy implementation pattern used across all Twitter clients.

## Architecture Overview

All Twitter clients follow a consistent pattern for proxy support:

1. **Shared Proxy Utility**: `createProxiedFetch()` from `../../utils/createProxiedFetch`
2. **AgentProxyConfig**: Configuration object passed to all clients
3. **Consistent Authentication**: Similar header management across clients
4. **Independent Operation**: Each client can work independently with proxy support

## Implementation Pattern

### 1. Constructor Setup

```typescript
constructor(
  agentData: FullTwitterAgent,
  proxyConfig?: AgentProxyConfig,
) {
  this.proxyConfig = proxyConfig || { enabled: false }
}
```

### 2. Proxy Fetch Creation

```typescript
private createProxiedFetch(): typeof undiciFetch {
  return createProxiedFetch(this.proxyConfig)
}
```

### 3. Authentication Headers

```typescript
private async installAuthHeaders(headers: UndiciHeaders): Promise<void> {
  headers.set("authorization", `Bearer ${this.bearerToken}`)
  headers.set("User-Agent", "...")
  headers.set("x-twitter-auth-type", "OAuth2Client")
  // ... other headers
}
```

### 4. Authenticated Fetch Method

```typescript
async getAuthenticatedFetch(): Promise<
  (input: UndiciRequestInfo, init?: UndiciRequestInit) => Promise<UndiciResponse>
> {
  return async (input, init) => {
    const headers = new UndiciHeaders(init?.headers)
    await this.installAuthHeaders(headers)
    const proxiedFetch = this.createProxiedFetch()
    return proxiedFetch(input, { ...init, headers: headers as any })
  }
}
```

## Implemented Clients

- ✅ **TwitterAuthClient**: Full proxy support with cookie management
- ✅ **TwitterPostClient**: Full proxy support for posting operations
- 🚧 **TwitterFetchClient**: To be implemented
- 🚧 **TwitterInteractionClient**: To be implemented

## Usage

All Twitter API requests automatically go through the proxy layer when enabled:

```typescript
const client = new TwitterPostClient(agentData, undefined, proxyConfig)
await client.initialize()

// All requests will use proxy if configured
const result = await client.createPost()
```

## Adding Proxy Support to New Clients

1. Import required dependencies:

   ```typescript
   import { createProxiedFetch } from "../../utils/createProxiedFetch"
   import { AgentProxyConfig } from "../../utils/getAgentProxy"
   import { UndiciHeaders, UndiciRequestInfo, UndiciRequestInit } from "undici"
   ```

2. Add proxyConfig to constructor and implement the four core methods above

3. Use `this.createProxiedFetch()` for all API calls

4. Ensure all requests go through the proxy layer

## Benefits

- **Consistency**: All clients follow the same pattern
- **Maintainability**: Shared utility reduces code duplication
- **Flexibility**: Each client can work independently
- **Extensibility**: Easy to add proxy support to new clients
