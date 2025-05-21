# Slack Integration Setup Guide

This guide will help you set up the Slack integration for user signup notifications using Incoming Webhooks.

## 1. Set Up an Incoming Webhook

Since you only have access to limited scopes (`connections:write`, `authorizations:read`, `app_configurations:write`), we'll use Slack's Incoming Webhooks feature instead:

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Select your "Squib Slack Bot" app
3. Click on "Incoming Webhooks" in the sidebar
4. Toggle "Activate Incoming Webhooks" to On
5. Click "Add New Webhook to Workspace"
6. Choose the channel where you want the notifications to appear (e.g., #general or create a new #user-signups channel)
7. Click "Allow"
8. You'll see a new webhook URL in the list - copy this URL

## 2. Set Environment Variables

Add this to your `.env.local` file:

```
# Slack Webhook URL
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/TXXXXXXXX/BXXXXXXXX/XXXXXXXXXXXXXXXXXXXXXXXX
```

Replace the URL with the webhook URL you copied in step 1.

## 3. Test the Integration

1. Visit `/api/admin/test-slack-notification` in your browser to send a test message
2. Check the logs for any errors
3. Verify the message appears in the Slack channel you selected when creating the webhook

## Advantages of Webhooks

- No need for additional bot permissions
- Simpler to set up and maintain
- Messages go directly to a specific channel
- More secure as the webhook can only post to a single channel

## Troubleshooting

If messages aren't being sent:

1. Make sure you've copied the correct webhook URL
2. Check that the webhook URL is properly set in your environment variables
3. Verify the webhook hasn't been deleted or disabled in Slack
4. Look for error messages in your server logs

For additional help, visit `/api/admin/test-slack-notification` to test your webhook configuration. 