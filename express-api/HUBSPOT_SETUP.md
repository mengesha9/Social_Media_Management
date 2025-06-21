# HubSpot Integration Setup

This document explains how to set up the HubSpot integration for processing Fireflies meeting data.

## Environment Variables

Add the following environment variable to your `.env` file:

```env
HUBSPOT_ACCESS_TOKEN=your_hubspot_private_app_token_here
```

## Getting Your HUBSPOT_ACCESS_TOKEN

1. Go to your HubSpot account settings
2. Navigate to "Integrations" → "Private Apps"
3. Click "Create a private app"
4. Give your app a name (e.g., "Fireflies Integration")
5. In the "Scopes" tab, select the following permissions:
   - `crm.objects.contacts.read`
   - `crm.objects.contacts.write`
   - `crm.objects.notes.read`
   - `crm.objects.notes.write`
6. Create the app and copy the access token
7. Add the token to your environment variables as `HUBSPOT_ACCESS_TOKEN`

## How It Works

When Fireflies sends webhook data to `/crm/process-meeting`, the system will:

1. **Extract Email Addresses**: Extract unique email addresses from:

   - `host_email`
   - `organizer_email`
   - `participants` array (handles comma-separated values)

2. **Process Each Contact**:

   - Check if contact exists in HubSpot using email
   - If contact doesn't exist: Create new contact with basic info
   - If contact exists: Use existing contact
   - Add a detailed note with meeting information

3. **Meeting Note Format**: Adds a formatted note containing:
   - Meeting title and date
   - Duration and transcript URL
   - List of participants
   - Meeting summary and key points
   - Automatic timestamp

## API Endpoints

### Process Meeting Data

```
POST /crm/process-meeting
```

Expected Fireflies webhook payload:

```json
{
  "meetingId": "meeting-id",
  "eventType": "event-type",
  "data": {
    "transcript": {
      "id": "transcript-id",
      "title": "Meeting Title",
      "date": 1234567890000,
      "duration": 30.5,
      "transcript_url": "https://app.fireflies.ai/view/...",
      "host_email": "host@example.com",
      "organizer_email": "organizer@example.com",
      "meeting_link": "https://meet.google.com/...",
      "participants": ["email1@example.com", "email2@example.com"],
      "summary": {
        "short_overview": "Brief overview",
        "bullet_gist": "• Key point 1\n• Key point 2",
        "gist": "Detailed summary"
      }
    }
  }
}
```

### Health Check

```
GET /crm/hubspot/health
```

Returns the health status of the HubSpot integration.

## Response Format

Success response:

```json
{
  "success": true,
  "message": "Meeting data processed successfully",
  "data": {
    "meetingId": "meeting-id",
    "eventType": "event-type",
    "processedAt": "2024-01-01T00:00:00.000Z",
    "hubspotResult": {
      "processedContacts": ["email1@example.com", "email2@example.com"],
      "contactCount": 2
    }
  }
}
```

Error response:

```json
{
  "success": false,
  "message": "Meeting data processed with errors",
  "data": {
    "meetingId": "meeting-id",
    "eventType": "event-type",
    "processedAt": "2024-01-01T00:00:00.000Z",
    "hubspotResult": {
      "processedContacts": ["email1@example.com"],
      "errors": ["email2@example.com: HubSpot API Error: 400 Bad Request"]
    }
  }
}
```

## Testing

You can test the integration by:

1. Setting up your HubSpot API key
2. Sending a test request to `/crm/process-meeting` with sample Fireflies data
3. Checking your HubSpot contacts to see if they were created/updated
4. Verifying that meeting notes were added to the contacts

## Troubleshooting

- **401 Unauthorized**: Check your HubSpot API key
- **403 Forbidden**: Verify your private app has the correct scopes
- **404 Not Found**: Contact doesn't exist (should be handled automatically)
- **Rate Limiting**: HubSpot has API rate limits, consider implementing retry logic for production

## Contact Properties

New contacts are created with:

- `email`: The contact's email address
- `firstname`: Extracted from email prefix (if possible)
- `lastname`: Extracted from email prefix (if possible)
- `lifecyclestage`: Set to "lead"
- `hs_lead_status`: Set to "NEW"
