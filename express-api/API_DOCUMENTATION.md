# Express API Documentation

## Overview
This document provides comprehensive documentation for the Express API server, covering both infrastructure details and API functionality.

## Infrastructure

### Technology Stack
- **Runtime**: Node.js (v20)
- **Framework**: Express.js
- **Language**: TypeScript
- **Package Manager**: pnpm
- **Container**: Docker
- **Database**: Uses a shared database package (@squib/db)

### Project Structure
```
express-api/
├── src/
│   ├── index.ts             # Entry point
│   ├── routes/              # API route definitions
│   │   ├── agent-routes.ts  # Agent-related endpoints
│   │   ├── actions-routes.ts# Action-related endpoints
│   │   └── stripe-routes.ts # Stripe integration endpoints
│   ├── stripe/              # Stripe integration handlers
│   │   ├── createSubscription.ts
│   │   ├── deleteSubscription.ts
│   │   ├── renewSubscription.ts
│   │   └── suspendSubscription.ts
│   ├── actions/             # Action handlers
│   └── types/               # TypeScript type definitions
├── Dockerfile               # Multi-stage Docker configuration
├── package.json             # Dependencies and scripts
└── tsconfig.json            # TypeScript configuration
```

### Deployment
The API is containerized using Docker with a multi-stage build process:
1. **Base Stage**: Sets up Node.js, pnpm, and installs dependencies
2. **Development Stage**: Configures the environment for development
3. **Build Stage**: Compiles TypeScript code
4. **Production Stage**: Creates a minimal production image

The application is designed to run in a container, exposing port 8081.

## API Functionality

### Server Configuration
- Default port: 8081 (configurable via PORT environment variable)
- Uses middleware for:
  - JSON request parsing
  - CORS support

### Endpoints

#### Health Check
- **GET /health**
  - Description: Simple health check endpoint
  - Response: `{ status: "ok" }`

#### Agent Routes
- Base path: `/agents`
  
- **GET /agents/agents/status**
  - Description: Returns status information (protected route)
  - Response: `{ status: "ok", user: [user_data] }`

- **POST /agents/action/create**
  - Description: Creates a new action
  - Response: `{ message: "Action created successfully" }`

#### Action Routes
- Base path: `/actions`

- **POST /actions/create**
  - Description: Creates a new action
  - Response: `{ message: "Action created successfully" }`

#### Stripe Integration
- Base path: `/stripe`

- **POST /stripe/webhook**
  - Description: Handles Stripe webhook events
  - Supported Events:
    - `customer.subscription.created`: Processes new subscriptions
    - `customer.subscription.updated`: Handles subscription updates and renewals
    - `customer.subscription.deleted`: Processes subscription cancellations
  - Response: `{ received: true }` or error details

### Stripe Integration Handlers
The API includes several handlers for Stripe-related operations:
- **createSubscription**: Processes new subscription creation
- **deleteSubscription**: Handles subscription deletion
- **suspendSubscription**: Manages subscription suspension
- **renewSubscription**: Processes subscription renewals

## Development

### Running Locally
```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev
```

### Building for Production
```bash
# Build TypeScript
pnpm build

# Run production server
pnpm start
```

### Docker Deployment
```bash
# Build the Docker image
docker build -t express-api .

# Run the container
docker run -p 8081:8081 express-api
```

## Dependencies
- **express**: Web framework for Node.js
- **cors**: Cross-Origin Resource Sharing middleware
- **dotenv**: Environment variable management
- **stripe**: Stripe API client for payment processing
- **drizzle-orm**: Database ORM
- **@squib/db**: Internal database package

## Configuration
The application uses environment variables for configuration. Key variables include:
- `PORT`: Server port (default: 8081)

Additional configuration may be required for Stripe integration and database connectivity. 