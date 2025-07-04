# Custom Models Setup Guide - System-Wide Integration

This guide shows how to **completely replace** all OpenAI models across eliza-v2 with custom Anthropic and Together.ai models using a plugin-based approach.

## 🚀 **SYSTEM-WIDE INTEGRATION**

**This setup ensures that ANY plugin (including `@elizaos/plugin-twitter`) will use your custom models instead of OpenAI models. No more OpenAI calls anywhere in the system!**

## Prerequisites

1. **Anthropic API Key**: Get from [Anthropic Console](https://console.anthropic.com/)
2. **Together AI API Key**: Get from [Together AI Platform](https://api.together.xyz/)
3. **Twitter API Access**: For Twitter bot functionality

## Installation

### 1. Build the Custom Models Plugin

```bash
# Navigate to the custom models plugin
cd eliza-v2/packages/plugin-custom-models

# Install dependencies and build
bun install
bun run build
```

### 2. Install Main Dependencies

```bash
# Navigate back to main directory
cd eliza-v2

# Install all dependencies
bun install
```

### 3. Set up Environment Variables

Create a `.env` file in the `eliza-v2` directory:

```env
# Custom AI Models Configuration
ANTHROPIC_API_KEY=your_anthropic_api_key_here
TOGETHER_API_KEY=your_together_api_key_here

# Twitter Configuration (for Twitter bot functionality)
TWITTER_USERNAME=your_twitter_username
TWITTER_PASSWORD=your_twitter_password
TWITTER_EMAIL=your_twitter_email

# Alternative Twitter API configuration
TWITTER_API_KEY=your_twitter_api_key
TWITTER_API_SECRET=your_twitter_api_secret
TWITTER_ACCESS_TOKEN=your_twitter_access_token
TWITTER_ACCESS_TOKEN_SECRET=your_twitter_access_token_secret

# Database Configuration
DATABASE_URL=postgresql://user:password@localhost:5432/eliza

# Optional: Logging level
LOG_LEVEL=info
```

## Model Configuration

The custom models plugin registers the following models with **priority 1000** (highest):

- **TEXT_SMALL**: Claude 3.5 Haiku (`claude-3-5-haiku-latest`)
- **TEXT_LARGE**: Claude Sonnet 4 (`claude-sonnet-4-20250514`)
- **TEXT_EMBEDDING**: Together.ai multilingual-e5-large-instruct (1024 dimensions)

## Usage

### Character File Configuration

**CRITICAL**: Add the custom models plugin as the **FIRST** plugin in your character's plugin array:

```typescript
export const character: Character = {
  name: 'YourBot',
  plugins: [
    // 🚨 MUST BE FIRST to override all other model registrations
    '@elizaos/plugin-custom-models',

    // Core required plugins
    '@elizaos/plugin-sql',
    '@elizaos/plugin-twitter',

    // ❌ NEVER include these - they register OpenAI models:
    // '@elizaos/plugin-openai',
    // '@elizaos/plugin-anthropic',

    // Optional: Other plugins will now use your custom models
    ...(process.env.DISCORD_API_TOKEN ? ['@elizaos/plugin-discord'] : []),
  ],
  // ... rest of your character configuration
};
```

### Running Your Bot

```bash
# Start your bot - it will automatically use custom models
bun run start

# Or use the CLI
elizaos start --character path/to/your/character.ts
```

## 🔥 **Key Benefits**

- **Zero OpenAI calls**: Completely eliminates OpenAI API usage
- **System-wide replacement**: Works with ALL plugins automatically
- **High priority override**: Ensures your models take precedence
- **Automatic integration**: No manual model registration needed

## Verification

When your bot starts, you should see logs like:

```
🚀 Initializing custom models plugin
Registering Claude 3.5 Haiku for TEXT_SMALL
Registering Claude Sonnet 4 for TEXT_LARGE
Registering Together.ai embeddings for TEXT_EMBEDDING
✅ Custom models plugin initialized successfully
🔥 All OpenAI models have been replaced with custom handlers
```

## Plugin Order Importance

**The order of plugins in your character file matters!**

✅ **Correct Order:**

```typescript
plugins: [
  '@elizaos/plugin-custom-models', // FIRST - registers custom models
  '@elizaos/plugin-sql', // SQL support
  '@elizaos/plugin-twitter', // Will use custom models
];
```

❌ **Wrong Order:**

```typescript
plugins: [
  '@elizaos/plugin-twitter', // Might register default models first
  '@elizaos/plugin-custom-models', // Too late to override
];
```

## Troubleshooting

### Common Issues

1. **"No TEXT_EMBEDDING model registered"**

   - Ensure `@elizaos/plugin-custom-models` is FIRST in your plugins array
   - Check that your `TOGETHER_API_KEY` is set correctly

2. **Still seeing OpenAI API calls**

   - Verify plugin order in character file
   - Remove any `@elizaos/plugin-openai` references
   - Check logs for custom models plugin initialization

3. **API Key Errors**
   - Verify environment variables are loaded correctly
   - Check that API keys are valid and have sufficient credits

### Debug Mode

Set `LOG_LEVEL=debug` in your `.env` file to see detailed logging:

```env
LOG_LEVEL=debug
```

## Model Costs

- **Claude 3.5 Haiku**: ~$0.25/1M input tokens, ~$1.25/1M output tokens
- **Claude Sonnet 4**: ~$3/1M input tokens, ~$15/1M output tokens
- **Together.ai Embeddings**: ~$0.02/1M tokens

## Advanced Configuration

### Custom Model Parameters

Modify `eliza-v2/packages/plugin-custom-models/src/index.ts` to adjust model parameters:

```typescript
const response = await anthropic.messages.create({
  model: 'claude-3-5-haiku-latest',
  max_tokens: 1500, // Adjust as needed
  temperature: 0.8, // Adjust creativity
  // Add other parameters as needed
});
```

### Plugin Development

The custom models plugin structure:

```
eliza-v2/packages/plugin-custom-models/
├── src/
│   └── index.ts              # Main plugin with model handlers
├── package.json              # Plugin dependencies
├── tsconfig.json            # TypeScript config
└── dist/                    # Built plugin (after `bun run build`)
```

## File Structure

```
eliza-v2/
├── packages/
│   └── plugin-custom-models/          # Custom models plugin
├── example-twitter-character-with-plugin.ts  # Example character file
├── CUSTOM_MODELS_SETUP.md            # This setup guide
└── .env                              # Environment variables
```

## Support

If you encounter issues:

1. **Check Plugin Load Order**: Ensure `@elizaos/plugin-custom-models` is first
2. **Verify Environment Variables**: Check API keys are set correctly
3. **Check Build Status**: Ensure plugin is built (`bun run build`)
4. **Review Logs**: Look for plugin initialization messages
5. **Test Individual Models**: Use the verification logs to check model availability

## Next Steps

- Create your character file using the example as a template
- Set your API keys in `.env`
- Build the plugin and start your bot
- Enjoy OpenAI-free AI conversations! 🎉
