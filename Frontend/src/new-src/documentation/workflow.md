# Development Workflow

This guide documents the recommended development workflow for working with the `new-src` codebase.

## Table of Contents

- [Setup and Environment](#setup-and-environment)
- [Development Cycle](#development-cycle)
- [Feature Development Process](#feature-development-process)
- [Testing Strategy](#testing-strategy)
- [Deployment Process](#deployment-process)
- [Troubleshooting Common Issues](#troubleshooting-common-issues)

## Setup and Environment

### Initial Setup

1. **Clone the repository**:
   ```bash
   git clone [repository-url]
   cd [project-directory]
   ```

2. **Install dependencies**:
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up environment variables**:
   - Copy `.env.example` to `.env.local`
   - Fill in the required environment variables:
     - `NEXT_PUBLIC_API_URL`: API URL for the application
     - `COOKIE_SECRET`: Secret for cookie encryption
     - `TOGETHER_API_KEY`: API key for Together AI
     - `DATABASE_URL`: URL for database connection
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anonymous key
     - `NEXT_PUBLIC_SUPABASE_URL`: Supabase instance URL
     - `NEXT_PUBLIC_APP_URL`: Public URL for the application
     - `NEXT_PUBLIC_GO_API_URL`: Backend Go API URL
     - `NEXT_PUBLIC_STRIPE_PK`: Stripe public key
     - `STRIPE_SK`: Stripe secret key
     - `NEXT_PUBLIC_MONTHLY_PRICE_ID`: Stripe monthly subscription price ID
     - `NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID`: Stripe additional agent price ID
     - `NEXT_PUBLIC_HOURLY_PRICE_ID`: Stripe hourly price ID
     - `SENDGRID_API_KEY`: SendGrid API key for email services

4. **Start the development server**:
   ```bash
   npm run dev:local
   # or
   yarn dev:local
   ```

### Environment Variables

The application requires several environment variables to function properly:

| Variable | Description | Required |
|----------|-------------|----------|
| `NEXT_PUBLIC_API_URL` | API URL for the application | Yes |
| `COOKIE_SECRET` | Secret for cookie encryption | Yes |
| `TOGETHER_API_KEY` | API key for Together AI | Yes |
| `DATABASE_URL` | URL for database connection | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase instance URL | Yes |
| `NEXT_PUBLIC_APP_URL` | Public URL for the application | Yes |
| `NEXT_PUBLIC_GO_API_URL` | Backend Go API URL | Yes |
| `NEXT_PUBLIC_STRIPE_PK` | Stripe public key | Yes |
| `STRIPE_SK` | Stripe secret key | Yes |
| `NEXT_PUBLIC_MONTHLY_PRICE_ID` | Stripe monthly subscription price ID | Yes |
| `NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID` | Stripe additional agent price ID | Yes |
| `NEXT_PUBLIC_HOURLY_PRICE_ID` | Stripe hourly price ID | Yes |
| `SENDGRID_API_KEY` | SendGrid API key for email services | Yes |

## Development Cycle

### 1. Branch Management

Always create a new branch for each feature or bugfix:

```bash
git checkout -b feature/feature-name
# or
git checkout -b bugfix/bug-description
```

### 2. Code, Test, Commit

Follow this iterative process:

1. Write code following the project's coding standards
2. Test your changes locally
3. Commit with descriptive messages following the Conventional Commits format
4. Repeat until the feature or bugfix is complete

```bash
# Example commit flow
git add .
git commit -m "feat(component): add agent status indicator"
```

### 3. Keeping Up-to-Date

Regularly sync your branch with the main branch to avoid conflicts:

```bash
git checkout main
git pull
git checkout your-branch
git merge main
# or
git rebase main
```

### 4. Before Submitting a PR

Run these checks before submitting your PR:

```bash
# Lint your code
npm run lint

# Run tests
npm run test // TODO: add coverage

# Build the application
npm run build
```

## Feature Development Process

Follow this process when developing new features:

### 1. Planning Phase

- Understand requirements
- Consider the architectural impact
- Plan your approach and break down tasks

### 2. Implementation Phase

1. **Start with types/interfaces**:
   - Define the data structures and types first
   - Create necessary interfaces in appropriate files

2. **Implement server actions**:
   - Develop and test server-side functionality
   - Ensure proper error handling and response formats

3. **Create UI components**:
   - Build the user interface components
   - Connect them to server actions

4. **Add tests**:
   - Write unit tests for critical functionality
   - Test edge cases and error scenarios

### 3. Review Phase

- Self-review your code
- Address any TODOs or FIXMEs
- Ensure documentation is updated

### 4. Submission Phase

- Create a PR with a detailed description
- Request reviews from appropriate team members
- Address feedback and iterate as needed

## Deployment Process

### Environments

The application has several deployment environments:

1. **Development**: For ongoing development
2. **Staging**: For testing before production
3. **Production**: Live environment

### Deployment Flow

1. **PR Merged**: When a PR is merged to main, it triggers the CI/CD pipeline
2. **CI Checks**: The pipeline runs tests and builds the application
3. **Staging Deployment**: If checks pass, the code is deployed to staging
4. **Production Deployment**: After validation on staging, manual approval deploys to production

### Monitoring Deployments

- Check deployment status in the CI/CD dashboard
- Monitor application performance and errors after deployment
- Be prepared to rollback if necessary