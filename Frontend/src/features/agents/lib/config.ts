interface PersonaConfig {
  name: string;
  clients: string[];
  plugins: string[];
  topics: string[];
  adjectives: string[];
  style: {
    all: string[];
    chat: string[];
    post: string[];
  };
  modelProvider: string;
  settings: {
    model: string;
    TWITTER_USERNAME: string;
    TWITTER_PASSWORD: string;
    TWITTER_EMAIL: string;
    TWITTER_COOKIES: string;
    POST_INTERVAL_MIN: string;
    POST_INTERVAL_MAX: string;
  };
  bio: string[];
  lore: string[];
  knowledge: string[];
  messageExamples: string[];
  postExamples: string[];
}

export type { PersonaConfig };
