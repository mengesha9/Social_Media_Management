import { Plugin, ModelType, type IAgentRuntime, logger } from '@elizaos/core';
import { anthropic } from '@ai-sdk/anthropic';
import { togetherai } from '@ai-sdk/togetherai';
import { embed, generateText } from 'ai';

// Anthropic Claude 3.5 Haiku handler (for TEXT_SMALL)
export const claudeHaikuHandler = async (runtime: IAgentRuntime, params: any) => {
  try {
    if (params === null || params === undefined) {
      logger.warn('No params provided for Claude Haiku handler');
      return '';
    }
    logger.debug('Claude Haiku handler called with params.text:', params.text);
    logger.debug('Claude Haiku handler called with params.prompt:', params.prompt);
    logger.debug('Claude Haiku handler called with params.input:', params.input);
    const response = await generateText({
      model: anthropic('claude-3-5-haiku-20241022'),
      prompt: params.prompt || params.input || params.text,
      system: runtime.character.system ?? undefined,
      maxTokens: params.maxTokens || 1000,
      temperature: params.temperature || 0.7,
    });
    logger.debug('Claude Haiku response:', response);

    return response.text;
  } catch (error) {
    logger.error('Claude Haiku error:', error);
    throw error;
  }
};

// Anthropic Claude Sonnet 4 handler (for TEXT_LARGE)
export const claudeSonnetHandler = async (runtime: IAgentRuntime, params: any) => {
  try {
    logger.debug('Claude Sonnet handler called with params.text:', params.text);
    logger.debug('Claude Sonnet handler called with params.prompt:', params.prompt);
    logger.debug('Claude Sonnet handler called with params.input:', params.input);
    const response = await generateText({
      model: anthropic('claude-sonnet-4-20250514'),
      prompt: params.prompt || params.input || params.text,
      system: runtime.character.system ?? undefined,
      maxTokens: params.maxTokens || 2000,
      temperature: params.temperature || 0.7,
    });
    logger.debug('Claude Sonnet response:', response);
    return response.text;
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

    logger.debug('Together embedding handler called with params.text:', params.text);
    logger.debug('Together embedding handler called with params.prompt:', params.prompt);
    logger.debug('Together embedding handler called with params.input:', params.input);
    const response = await embed({
      model: togetherai.textEmbeddingModel('multilingual-e5-large-instruct'),
      value: text,
    });

    return response.embedding;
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
      async (runtime: IAgentRuntime, params: any) => claudeHaikuHandler(runtime, params),
      'custom-anthropic',
      1000 // Very high priority
    );

    logger.info('Registering Claude Sonnet 4 for TEXT_LARGE');
    runtime.registerModel(
      ModelType.TEXT_LARGE,
      async (runtime: IAgentRuntime, params: any) => claudeSonnetHandler(runtime, params),
      'custom-anthropic',
      1000 // Very high priority
    );

    logger.info('Registering Together.ai embeddings for TEXT_EMBEDDING');
    runtime.registerModel(
      ModelType.TEXT_EMBEDDING,
      async (runtime: IAgentRuntime, params: any) => togetherEmbeddingHandler(runtime, params),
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
