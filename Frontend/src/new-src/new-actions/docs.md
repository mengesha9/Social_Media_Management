# Squib Actions Documentation

## Table of Contents

- [Authentication Actions](#authentication-actions)
  - [Main Authentication Functions](#main-authentication-functions)
    - [sendVerificationEmail](#sendverificationemail)
    - [validateEmailVerification](#validateemailverification)
    - [checkProfileCompletion](#checkprofilecompletion)
  - [Helper Functions](#helper-functions)
    - [generateVerificationUrl](#generateverificationurl)
    - [sendEmail](#sendemail)
    - [updateUserValidation](#updateuservalidation)
    - [checkEmailValidation](#checkemailvalidation)
- [Agent Actions](#agent-actions)
  - [Main Agent Functions](#main-agent-functions)
    - [getAgents](#getagents)
  - [Agent Helper Functions](#agent-helper-functions)
    - [getAgentsByUser](#getagentsbyuser)
    - [getAgentsStatus](#getagentsstatus)
- [Overview Actions](#overview-actions)
  - [Dashboard Functions](#dashboard-functions)
    - [getDashboardMetrics](#getdashboardmetrics)
    - [getRecentActivities](#getrecentactivities)
  - [Overview Helper Functions](#overview-helper-functions)
    - [getOverviewAgents](#getoverviewagents)
    - [calculatePeriodDates](#calculateperioddates)
    - [getPreviousPeriodAgentCount](#getpreviousperiodagentcount)
    - [getCurrentPeriodInteractions](#getcurrentperiodinteractions)
    - [getPreviousPeriodInteractions](#getpreviousperiodinteractions)
    - [getTotalInteractionsAllTime](#gettotalinteractionsalltime)
    - [calculateReliabilityMetrics](#calculatereliabilitymetrics)
    - [calculateAgentPercentageChange](#calculateagentpercentagechange)
    - [calculateInteractionPercentageChange](#calculateinteractionpercentagechange)
    - [getRecentActivities](#getrecentactivities-1)
- [Utility Functions](#utility-functions)
  - [Fetch Utilities](#fetch-utilities)
    - [onFetch](#onfetch)

# Authentication Actions

This documentation provides an overview of the authentication-related functions in the Squib application.

## Main Authentication Functions

### `sendVerificationEmail`

Sends a verification email to a user with a link to verify their email address.

**Parameters:**

- `userId`: The user's ID
- `email`: The user's email address
- `name`: The user's name
- `verificationUrl`: The base verification URL

**Returns:**

- `{ success: boolean, error?: string }`: Indicates whether the email was sent successfully and provides an error message if unsuccessful.

### `validateEmailVerification`

Validates an email verification token and updates the user's verification status if valid.

**Parameters:**

- `userId`: The user's ID
- `token`: The verification token

**Returns:**

- `{ success: boolean, error?: string }`: Indicates whether the validation was successful and provides an error message if unsuccessful.

### `checkProfileCompletion`

Checks the completion status of a user's profile, including email verification and other onboarding steps.

**Parameters:**

- `userId`: The user's ID

**Returns:**

- `{ success: boolean, error?: string, data?: ProfileCompletion }`: Indicates whether the check was successful and provides profile completion data.

**Note:**

- TODO: Add the viewedAnalytics status to the Promise.all implementation.
- Currently only checks email verification, buildCompleted, agentDeployed status. Other statuses (viewedAnalytics) are hardcoded to false.

## Helper Functions

### `generateVerificationUrl`

Generates a verification URL with an encoded token containing the user ID and timestamp.

**Parameters:**

- `userId`: The user's ID
- `verificationUrl`: The base verification URL

**Returns:**

- A complete verification URL with an encoded token.

### `sendEmail`

Sends an email using SendGrid API.

**Parameters:**

- `email`: The recipient's email address
- `name`: The recipient's name
- `subject`: The email subject
- `content`: The HTML content of the email

**Returns:**

- `boolean`: Indicates whether the email was sent successfully.

### `updateUserValidation`

Updates a user's email verification status in the database.

**Parameters:**

- `userId`: The user's ID

**Returns:**

- `boolean`: Indicates whether the user's verification status was updated successfully.

### `checkEmailValidation`

Checks if a user's email has been verified.

**Parameters:**

- `userId`: The user's ID

**Returns:**

- `boolean`: Indicates whether the user's email has been verified.

# Agent Actions

This section documents functions related to agent management in the Squib application.

## Main Agent Functions

### `getAgents`

Retrieves all agents and their status for a specific user.

**Parameters:**

- `userId`: The user's ID

**Returns:**

- `{ success: boolean, error?: string, data: { agents: AgentSchema[], agentStatus: AgentStatusSchema } }`: Indicates whether the agents were retrieved successfully and provides the agents and their status.

## Agent Helper Functions

### `getAgentsByUser`

Retrieves all agents for a specific user from the database.

**Parameters:**

- `userId`: The user's ID

**Returns:**

- `{ success: boolean, error?: string, data: { agents: AgentSchema[] } }`: Indicates whether the agents were retrieved successfully and provides the agents.

### `getAgentsStatus`

Retrieves the status of specified agents from the GO API.

**Parameters:**

- `agents`: An array of agent objects

**Returns:**

- `{ success: boolean, error?: string, data: { agentStatus: AgentStatusSchema } }`: Indicates whether the agent status was retrieved successfully and provides the status data.

# Overview Actions

This section documents functions related to dashboard and overview metrics in the Squib application.

## Dashboard Functions

### `getDashboardMetrics`

Retrieves metrics for the user's dashboard, including agent growth rate, interaction rates, and uptime statistics.

**Parameters:**

- `userId`: The user's ID

**Returns:**

- `{ success: boolean, error?: string, data: { metrics: DashboardMetrics } }`: Provides dashboard metrics data with the following properties:
  - `agentsRateChange`: Percentage change in number of agents
  - `agentsRateChangeStatus`: Whether the change is "positive" or "negative"
  - `totalInteractions`: Total number of interactions across all agents
  - `interactionRateChange`: Percentage change in interactions
  - `rateChangeStatus`: Whether the interaction change is "positive" or "negative"
  - `uptimePercentage`: Current uptime percentage
  - `uptimeRateChange`: Change in uptime percentage
  - `uptimeRateChangeStatus`: Whether the uptime change is "positive" or "negative"

### `getRecentActivities`

Retrieves recent activities for all of a user's agents.

**Parameters:**

- `userId`: The user's ID

**Returns:**

- `{ success: boolean, error?: string, data: { recentActivities: RecentActivity[] } }`: Provides an array of recent activities with the following properties for each:
  - `actionId`: The ID of the action
  - `agentId`: The ID of the agent
  - `timestamp`: The timestamp of the activity
  - `agentName`: The name of the agent
  - `profile`: The profile information
  - `type`: The type of action (optional)
  - `platform`: The platform where the action occurred (optional)

## Overview Helper Functions

### `getOverviewAgents`

Retrieves all agents for a specific user for use in overview metrics.

**Parameters:**
- `userId`: The user's ID

**Returns:**
- `{ success: boolean, error?: string, data: { agents: AgentSchema[] } }`: The agents belonging to the user.

### `calculatePeriodDates`

Calculates the date ranges for current and previous periods used in metric calculations.

**Returns:**
- `{ currentDate: Date, currentPeriodStart: Date, previousPeriodStart: Date, previousPeriodEnd: Date }`: Date objects representing the time periods for metric calculations.

### `getPreviousPeriodAgentCount`

Retrieves the number of agents a user had in the previous period.

**Parameters:**
- `userId`: The user's ID
- `currentPeriodStart`: The start date of the current period

**Returns:**
- `{ success: boolean, error?: string, data: { count: number } }`: The number of agents in the previous period.

### `getCurrentPeriodInteractions`

Retrieves the number of interactions for a set of agents in the current period.

**Parameters:**
- `agentIds`: Array of agent IDs
- `currentPeriodStart`: The start date of the current period

**Returns:**
- `{ success: boolean, error?: string, data: { count: number } }`: The number of interactions in the current period.

### `getPreviousPeriodInteractions`

Retrieves the number of interactions for a set of agents in the previous period.

**Parameters:**
- `agentIds`: Array of agent IDs
- `previousPeriodStart`: The start date of the previous period
- `currentPeriodStart`: The start date of the current period (end of previous period)

**Returns:**
- `{ success: boolean, error?: string, data: { count: number } }`: The number of interactions in the previous period.

### `getTotalInteractionsAllTime`

Retrieves the total number of interactions for a set of agents across all time.

**Parameters:**
- `agentIds`: Array of agent IDs

**Returns:**
- `{ success: boolean, error?: string, data: { count: number } }`: The total number of interactions.

### `calculateReliabilityMetrics`

Calculates the uptime reliability metrics for agents.

**Returns:**
- `{ reliabilityPercentageChange: number, currentReliability: number }`: The percentage change in reliability and current reliability percentage.

### `calculateAgentPercentageChange`

Calculates the percentage change in the number of agents between periods.

**Parameters:**
- `currentCount`: Current number of agents
- `previousCount`: Previous number of agents

**Returns:**
- `number`: The percentage change in agent count.

### `calculateInteractionPercentageChange`

Calculates the percentage change in the number of interactions between periods.

**Parameters:**
- `currentCount`: Current number of interactions
- `previousCount`: Previous number of interactions

**Returns:**
- `number`: The percentage change in interaction count.

### `getRecentActivities`

Retrieves recent activities for a set of agents.

**Parameters:**
- `agentIds`: Array of agent IDs
- `limit`: Maximum number of activities to return

**Returns:**
- `{ success: boolean, error?: string, data: { recentActivities: RecentActivity[] } }`: Recent activities for the specified agents.

# Utility Functions

This section documents utility functions used across the Squib application.

## Fetch Utilities

### `onFetch`

A comprehensive server-side fetch utility with authentication, abort control, automatic retries, and token refresh.

**Parameters:**

- `url`: The URL to fetch from
- `options`: Request options (optional)
- `timeoutMs`: Timeout in milliseconds (default: 30000)
- `requireAuth`: Whether authentication is required (default: true)
- `retryCount`: Number of retries for failed requests (default: 1)

**Returns:**

- `Response`: The fetch response object
