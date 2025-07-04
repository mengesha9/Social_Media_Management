import Anthropic from '@anthropic-ai/sdk';
import { Together } from 'together-ai';
import { ModelType, type IAgentRuntime } from '@elizaos/core';

const anthropicApiKey = process.env.ANTHROPIC_API_KEY;
const togetherApiKey = process.env.TOGETHER_API_KEY;
if (!anthropicApiKey || !togetherApiKey) {
  throw new Error('ANTHROPIC_API_KEY or TOGETHER_API_KEY are not set');
}

// Initialize clients
const anthropic = new Anthropic({
  apiKey: anthropicApiKey,
});

const together = new Together({
  apiKey: togetherApiKey,
});

// Anthropic Claude 3.5 Haiku handler (for TEXT_SMALL)
export const claudeHaikuHandler = async (runtime: IAgentRuntime, params: any) => {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-3-5-haiku-latest',
      max_tokens: params.maxTokens || 1000,
      temperature: params.temperature || 0.7,
      messages: [
        {
          role: 'user',
          content: params.prompt || params.input || params.text,
        },
      ],
    });

    const textContent = response.content.find((content) => content.type === 'text');
    return (textContent as any)?.text || '';
  } catch (error) {
    console.error('Claude Haiku error:', error);
    throw error;
  }
};

// Anthropic Claude Sonnet 4 handler (for TEXT_LARGE)
export const claudeSonnetHandler = async (runtime: IAgentRuntime, params: any) => {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: params.maxTokens || 2000,
      temperature: params.temperature || 0.7,
      messages: [
        {
          role: 'user',
          content: params.prompt || params.input || params.text,
        },
      ],
    });

    const textContent = response.content.find((content) => content.type === 'text');
    return (textContent as any)?.text || '';
  } catch (error) {
    console.error('Claude Sonnet error:', error);
    throw error;
  }
};

// Together.ai Embedding handler (for TEXT_EMBEDDING)
export const togetherEmbeddingHandler = async (runtime: IAgentRuntime, params: any) => {
  try {
    // Handle null/empty params for dimension checking
    if (!params || params === null) {
      // Return a dummy embedding with the correct dimension for dimension setup
      // multilingual-e5-large-instruct has 1024 dimensions
      return new Array(1024).fill(0);
    }

    const text = params.text || params.prompt || params.input;
    if (!text) {
      throw new Error('No text provided for embedding');
    }

    const response = await together.embeddings.create({
      model: 'multilingual-e5-large-instruct',
      input: text,
    });

    return response.data[0]?.embedding || [];
  } catch (error) {
    console.error('Together embedding error:', error);
    throw error;
  }
};

// Function to register all custom model handlers
export const registerCustomModels = (runtime: IAgentRuntime) => {
  // Register Claude Haiku for small text generation
  runtime.registerModel(
    ModelType.TEXT_SMALL,
    async (params: any) => claudeHaikuHandler(runtime, params),
    'custom-anthropic',
    100 // High priority to override defaults
  );

  // Register Claude Sonnet for large text generation
  runtime.registerModel(
    ModelType.TEXT_LARGE,
    async (params: any) => claudeSonnetHandler(runtime, params),
    'custom-anthropic',
    100 // High priority to override defaults
  );

  // Register Together.ai for embeddings
  runtime.registerModel(
    ModelType.TEXT_EMBEDDING,
    async (params: any) => togetherEmbeddingHandler(runtime, params),
    'custom-together',
    100 // High priority to override defaults
  );

  console.log('Custom model handlers registered successfully');
};
