# CRM Integration Testing Setup Guide

This guide covers the setup process for integrating HubSpot CRM with Fireflies meeting transcription service, including Claude AI analysis and Slack notifications for internal meetings.

## 🔧 **Required Environment Variables**

Create a `.env` file in the `express-api` directory with the following variables:

```bash
# Express API Configuration
PORT=8081
EXPRESS_SECRET=your-express-secret-key-here

# Claude/Anthropic AI Configuration
ANTHROPIC_API_KEY=your-anthropic-api-key-here

# HubSpot CRM Configuration
HUBSPOT_ACCESS_TOKEN=your-hubspot-access-token-here

# Slack Configuration (for internal meeting notifications)
SLACK_CRM_WEBHOOK_URL=your-slack-webhook-url-here
# Falls back to SLACK_WEBHOOK_URL if not set
SLACK_WEBHOOK_URL=your-slack-webhook-url-here

# Database Configuration (if needed)
DATABASE_URL=your-database-url-here

# Testing Configuration
API_BASE_URL=http://localhost:8081
```

## 🚀 **Step-by-Step Testing Guide**

### 1. **Start the Express API**

```bash
cd express-api
npm run dev
```

### 2. **Verify API is Running**

Check that the server starts on port 8081:

```bash
curl http://localhost:8081/health
```

### 3. **Run the CRM Integration Test**

```bash
# Test a single scenario
tsx src/crm/test-crm-integration.ts demo

# Test all scenarios
tsx src/crm/test-crm-integration.ts all

# Test specific scenario
tsx src/crm/test-crm-integration.ts discovery
```

### 4. **Available Test Scenarios**

- `demo` - Product demonstration meeting
- `discovery` - Needs assessment call
- `networking` - Relationship building meeting
- `quickchat` - Brief status update
- `hiring` - Interview process
- `all` - Run all scenarios

## 🔍 **Troubleshooting**

### Common Issues:

1. **403 Forbidden Error**

   - Make sure `EXPRESS_SECRET` is set in your environment
   - Verify the secret matches what the API expects

2. **Claude API Errors**

   - Check that `ANTHROPIC_API_KEY` is valid
   - Ensure you have sufficient credits

3. **HubSpot API Errors**

   - Verify `HUBSPOT_ACCESS_TOKEN` is correct
   - Check HubSpot API permissions

4. **Port Issues**
   - Express API runs on 8081 by default
   - Check no other services are using this port

## 📋 **Complete Flow Overview**

The CRM integration follows this flow:

1. **Fireflies Webhook** → `POST /crm/process-meeting`
2. **Authentication Check** → Validates `X-Express-Secret` header
3. **Meeting Type Detection** → Checks if meeting is internal or external
4. **Claude Analysis** → Uses specialized prompts based on meeting type
   - Demo meetings get demo-specific prompts
   - General meetings use comprehensive analysis
5. **Routing Decision**:
   - **Internal Meetings** → Sent to Slack team channel
   - **External Meetings** → Processed in HubSpot CRM
6. **HubSpot Processing** → Creates/updates contacts and adds meeting notes
7. **Response** → Returns both Claude analysis and processing results

## 🧪 **Testing Individual Components**

### Test Claude Service Only:

```typescript
import ClaudeService from "./claude/claude-service";
const claudeService = new ClaudeService();
const analysis = await claudeService.analyzeMeeting(meetingData);
```

### Test HubSpot Service Only:

```typescript
import HubSpotService from "./hubspot/hubspot-service";
const hubspotService = new HubSpotService();
const result = await hubspotService.processFirefliesData(meetingData);
```

### Test Health Check:

```bash
curl -H "X-Express-Secret: your-secret" http://localhost:8081/crm/hubspot/health
```

## 🔗 **Integration Points**

- **Fireflies → Express API**: Webhook receives meeting transcripts
- **Express API → Claude**: Analyzes meeting content with context-aware prompts
- **Express API → HubSpot**: Creates/updates contacts for external meetings
- **Express API → Slack**: Sends notifications for internal meetings
- **Response Format**: JSON with Claude analysis and processing results

## 🎯 **Key Features**

### Hot-Swappable Prompts

- **Demo-specific prompts**: Automatically detected when "demo" is in the title
- **General prompts**: Comprehensive analysis for other meeting types
- **Extensible system**: Easy to add new prompt types

### Smart Meeting Detection

- **Internal meetings**: Detected by participant domains or title keywords
- **External meetings**: All non-internal meetings processed in HubSpot
- **Claude validation**: Double-checks meeting classification

### Slack Integration

- **Internal meeting alerts**: Team visibility for internal discussions
- **Rich formatting**: Meeting details, participants, and summaries
- **Transcript links**: Direct access to full meeting content
