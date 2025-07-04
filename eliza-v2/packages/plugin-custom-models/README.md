# @elizaos/plugin-custom-models

Custom Anthropic and Together.ai model handlers plugin for ElizaOS.

## Overview

This plugin **completely replaces** all OpenAI models in ElizaOS with custom implementations:

- **TEXT_SMALL**: Claude 3.5 Haiku (`claude-3-5-haiku-latest`)
- **TEXT_LARGE**: Claude Sonnet 4 (`claude-sonnet-4-20250514`)
- **TEXT_EMBEDDING**: Together.ai multilingual-e5-large-instruct (1024 dimensions)

## Features

- ✅ Zero OpenAI dependencies
- ✅ High priority model registration (overrides all defaults)
- ✅ Automatic environment variable validation
- ✅ Comprehensive error handling
- ✅ System-wide integration

## Installation

```bash
# Build the plugin
bun install
bun run build
```

## Usage

Add this plugin **FIRST** in your character's plugin array:

```typescript
export const character: Character = {
  plugins: [
    '@elizaos/plugin-custom-models', // MUST BE FIRST
    '@elizaos/plugin-sql',
    '@elizaos/plugin-twitter',
    // ... other plugins
  ],
};
```

## Environment Variables

Required environment variables:

```env
ANTHROPIC_API_KEY=your_anthropic_api_key_here
TOGETHER_API_KEY=your_together_api_key_here
```

## Model Registration

The plugin registers models with priority 1000 to ensure they override any default implementations:

```typescript
runtime.registerModel(ModelType.TEXT_SMALL, claudeHaikuHandler, 'custom-anthropic', 1000);
runtime.registerModel(ModelType.TEXT_LARGE, claudeSonnetHandler, 'custom-anthropic', 1000);
runtime.registerModel(ModelType.TEXT_EMBEDDING, togetherEmbeddingHandler, 'custom-together', 1000);
```

## Dependencies

- `@anthropic-ai/sdk`: Claude API client
- `together-ai`: Together.ai API client
- `@elizaos/core`: ElizaOS core types and functions

## Development

```bash
# Watch mode for development
bun run dev

# Build for production
bun run build

# Clean build artifacts
bun run clean
```

## License

MIT
