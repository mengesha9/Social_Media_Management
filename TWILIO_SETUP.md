# Twilio SMS Integration Setup Guide

## Overview
This integration adds SMS notifications for agent actions, allowing users to approve, reject, or edit actions via text message.

## Environment Variables

Add the following to your `.env` file:

```bash
# Twilio Configuration
TWILIO_ACCOUNT_SID=your_account_sid_here
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+1234567890  # Your Twilio phone number
TWILIO_WEBHOOK_URL=https://your-domain.com/twilio/webhook/sms
USER_PHONE_NUMBER=+1234567890  # Default user phone to receive notifications
```

## Twilio Setup

1. **Create a Twilio Account**
   - Sign up at https://www.twilio.com
   - Get your Account SID and Auth Token from the console

2. **Get a Phone Number**
   - Purchase a phone number from Twilio console
   - Enable SMS capabilities for the number

3. **Configure Webhook**
   - In Twilio console, go to Phone Numbers > Manage > Active Numbers
   - Click on your phone number
   - In the Messaging section, set:
     - When a message comes in: `POST` to `https://your-domain.com/twilio/webhook/sms`
   - Save the configuration

## Installation

1. **Install dependencies**
   ```bash
   pnpm install
   ```

2. **Build the Twilio package**
   ```bash
   cd packages/twilio
   pnpm build
   ```

3. **Start the services**
   ```bash
   # Start express-api (handles webhooks)
   pnpm run dev:express
   
   # Start sigma-engine (sends notifications)
   pnpm run dev:sigma
   ```

## SMS Workflow

### When an action is created:
1. Agent creates a new action (post, reply, like, etc.)
2. SMS sent to user: "🤖 [Agent Name] wants to [action]: '[content]' Reply: Y/N/E"

### User responses:
- **Y/Yes**: Approve the action → "How to schedule? I/A/S"
  - **I/Instant**: Post immediately
  - **A/AI**: Let AI schedule optimally
  - **S/Schedule**: User provides date/time (MM/DD/YYYY HH:MM)
- **N/No**: Reject the action
- **E/Edit**: Edit the content → User sends new content → Back to scheduling

## Testing

1. **Test SMS Sending**
   ```bash
   curl -X POST http://localhost:8081/twilio/health \
     -H "X-Express-Secret: your_secret"
   ```

2. **Test with ngrok (for local development)**
   ```bash
   # Install ngrok
   npm install -g ngrok
   
   # Expose local server
   ngrok http 8081
   
   # Update TWILIO_WEBHOOK_URL with ngrok URL
   # Update webhook URL in Twilio console
   ```

3. **Monitor logs**
   - Check `express-api` logs for webhook activity
   - Check `sigma-engine` logs for notification sending

## Troubleshooting

### SMS not sending
- Verify environment variables are set
- Check Twilio account has SMS credits
- Verify phone numbers are in correct format (+1234567890)

### Webhooks not received
- Ensure webhook URL is publicly accessible
- Check Twilio webhook signature validation
- Verify express-api is running and healthy

### Actions not creating notifications
- Check if notification service is enabled (logs will show)
- Verify agent has approval mode enabled
- Check USER_PHONE_NUMBER is set

## Security Notes

- Never commit `.env` file with real credentials
- Use webhook signature validation (already implemented)
- Consider rate limiting for SMS to prevent abuse
- Store sensitive conversation data encrypted

## API Endpoints

### Express API
- `POST /twilio/webhook/sms` - Receives incoming SMS
- `POST /twilio/webhook/status` - SMS delivery status
- `GET /twilio/health` - Service health check

## Architecture

```
User Phone <-> Twilio <-> Express API <-> Notification Service <-> Database
                              ^
                              |
                        Sigma Engine
```

The system uses a conversation manager to track multi-step SMS interactions and maintain state between messages.