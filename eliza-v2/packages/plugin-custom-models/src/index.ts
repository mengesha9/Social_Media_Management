import { Plugin, ModelType, type IAgentRuntime, logger } from '@elizaos/core';
import Anthropic from '@anthropic-ai/sdk';
import { Together } from 'together-ai';

// Initialize clients
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

const together = new Together({
  apiKey: process.env.TOGETHER_API_KEY!,
});

// Anthropic Claude 3.5 Haiku handler (for TEXT_SMALL)
export const claudeHaikuHandler = async (runtime: IAgentRuntime, params: any) => {
  try {
    logger.debug('Claude Haiku handler called with params:', params);
    const response = await anthropic.messages.create({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: params.maxTokens || 1000,
      temperature: params.temperature || 0.7,
      messages: [
        {
          role: 'user',
          content: params.prompt || params.input || params.text,
        },
      ],
    });
    logger.debug('Claude Haiku response:', response);

    const textContent = response.content.find((content) => content.type === 'text');
    return (textContent as any)?.text || '';
  } catch (error) {
    logger.error('Claude Haiku error:', error);
    throw error;
  }
};

// Anthropic Claude Sonnet 4 handler (for TEXT_LARGE)
export const claudeSonnetHandler = async (runtime: IAgentRuntime, params: any) => {
  try {
    logger.debug('Claude Sonnet handler called with params:', params);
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
    logger.debug('Claude Sonnet response:', response);
    const textContent = response.content.find((content) => content.type === 'text');
    return (textContent as any)?.text || '';
  } catch (error) {
    logger.error('Claude Sonnet error:', error);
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
      logger.debug('No text provided for embedding, returning dummy data');
      return new Array(1024).fill(0);
    }

    const text = params.text || params.prompt || params.input;
    if (!text) {
      logger.error('No text provided for embedding, returning dummy data with 1024 dimensions');
      return new Array(1024).fill(0);
    }

    logger.debug('Together embedding handler called with params:', params);
    const response = await together.embeddings.create({
      model: 'multilingual-e5-large-instruct',
      input: text,
    });

    return response.data[0]?.embedding || [];
  } catch (error) {
    logger.error('Together embedding error:', error);
    throw error;
  }
};

// Plugin definition
export const customModelsPlugin: Plugin = {
  name: 'custom-models',
  description: 'Custom Anthropic and Together.ai model handlers',
  priority: 1000, // Very high priority to ensure it loads first

  init: async (config: any, runtime: IAgentRuntime) => {
    logger.info('🚀 Initializing custom models plugin');

    // Check for required environment variables
    if (!process.env.ANTHROPIC_API_KEY) {
      logger.warn('ANTHROPIC_API_KEY not found - Claude models will not work');
    }

    if (!process.env.TOGETHER_API_KEY) {
      logger.warn('TOGETHER_API_KEY not found - Together.ai embeddings will not work');
    }

    // Register custom models with very high priority
    logger.info('Registering Claude 3.5 Haiku for TEXT_SMALL');
    runtime.registerModel(
      ModelType.TEXT_SMALL,
      async (params: any) => claudeHaikuHandler(runtime, params),
      'custom-anthropic',
      1000 // Very high priority
    );

    logger.info('Registering Claude Sonnet 4 for TEXT_LARGE');
    runtime.registerModel(
      ModelType.TEXT_LARGE,
      async (params: any) => claudeSonnetHandler(runtime, params),
      'custom-anthropic',
      1000 // Very high priority
    );

    logger.info('Registering Together.ai embeddings for TEXT_EMBEDDING');
    runtime.registerModel(
      ModelType.TEXT_EMBEDDING,
      async (params: any) => togetherEmbeddingHandler(runtime, params),
      'custom-together',
      1000 // Very high priority
    );

    logger.info('✅ Custom models plugin initialized successfully');
    logger.info('🔥 All OpenAI models have been replaced with custom handlers');
  },

  // No other plugin features needed - this plugin is purely for model registration
  actions: [],
  evaluators: [],
  providers: [],
  services: [],
};

// Export the plugin as default
export default customModelsPlugin;
