import { useState } from 'react';

import { PersonaConfig } from '@/features/agents/lib/config';
import { createUrlPrompt } from './prompts/agent-prompts';

const fetchPersonaPrompt = async (
  prompt: string
): Promise<{ data: PersonaConfig | null; error: Error | null }> => {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.NEXT_PUBLIC_OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content:
              'You are a creative AI assistant that generates detailed persona configurations - your goal is to clone the person to the fullest extent possible - observe how they post - what they talk about - and make ideas based on that. You only respond with valid JSON objects that match the exact schema requested.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 1,
        max_tokens: 4000,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      return {
        data: null,
        error: new Error('API call failed'),
      };
    }

    const data = await response.json();
    return { data: JSON.parse(data.choices[0].message.content), error: null };
  } catch (error) {
    console.error('Error calling GPT:', error);
    return {
      data: null,
      error: error as Error,
    };
  }
};

type PersonaResult = {
  data: PersonaConfig | null;
  error: Error | null;
};

const generatePersonaFromUrls = async (
  urls: string[]
): Promise<PersonaResult> => {
  const urlsPrompt = urls.map((url) => `- ${url}`).join('\n');

  const prompt = createUrlPrompt(urlsPrompt);

  try {
    const personaConfig = await fetchPersonaPrompt(prompt);

    if (personaConfig.error) {
      return { data: null, error: personaConfig.error };
    }

    if (!personaConfig.data) {
      return { data: null, error: new Error('No persona data returned') };
    }

    const persona = personaConfig.data;

    // Force twitter as the only client
    persona.clients = ['twitter'];

    // Append specific Twitter account settings
    persona.settings = {
      ...persona.settings,
      TWITTER_USERNAME: 'wbiufeuofbwe',
      TWITTER_PASSWORD: 'cUjmif-roqwi6-xemhon',
      TWITTER_EMAIL: 'squib-wbiufeuofbwe@keshavbabu.com',
      TWITTER_COOKIES:
        '[{"key":"auth_token","value":"c16e4531f3e075a04004bfca5f450df91222f948","path":"/","secure":"TRUE","domain":".twitter.com","sameSite":"Lax","httpOnly":false},{"key":"ct0","value":"793882cfa40a82a0c176862105af424fc73f11c251ee4e8184a6df35faae5cdff3fae81b270ecae1face25e589499bce0de70a8637a76d89ef631db39009383357fa495ba6f715c86c56709f509927f2","path":"/","secure":"TRUE","domain":".twitter.com","sameSite":"Lax","httpOnly":false},{"key":"twid","value":"u%3D1876757509157093376","path":"/","secure":"TRUE","domain":".twitter.com","sameSite":"Lax","httpOnly":false}]',
      POST_INTERVAL_MIN: '10',
      POST_INTERVAL_MAX: '20',
    };

    return { data: persona, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
};

const sendPersonaToBackend = async (
  config: PersonaConfig
): Promise<{ data: PersonaConfig | null; error: Error | null }> => {
  try {
    const response = await fetch('https://squib.keshavbabu.com/agent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(config),
    });

    if (!response.ok) {
      return {
        data: null,
        error: new Error(`Backend API call failed: ${response.statusText}`),
      };
    }

    // console.log('Backend response:', data);
    const data = await response.json();
    return { data, error: null };
  } catch (error) {
    // console.error('Failed to send persona to backend:', error);
    return { data: null, error: error as Error };
  }
};

const usePrompt = () => {
  const [isLoading, setIsLoading] = useState(false);

  const generatePersona = async (urls: string[]) => {
    setIsLoading(true);
    const result = await generatePersonaFromUrls(urls);
    setIsLoading(false);
    return result;
  };

  const sendPersona = async (config: PersonaConfig) => {
    setIsLoading(true);
    const result = await sendPersonaToBackend(config);
    setIsLoading(false);
    return result;
  };

  return { generatePersona, sendPersona, isLoading };
};

export default usePrompt;
