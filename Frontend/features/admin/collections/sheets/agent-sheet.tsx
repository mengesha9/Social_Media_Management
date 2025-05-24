import { Button } from '@/components/ui/button';
import { useCollection } from '@/context/admin/collection-provider';
import { fetchSheetUser } from '@/mutations/admin/collections/new/fetchSheetUser';
import { toast } from '@/utils/toast';
import { agentsTable, charactersTable, usersTable } from '@squib/db';
import { InferSelectModel } from 'drizzle-orm';
import {
  BotIcon,
  CalendarArrowUp,
  CalendarPlusIcon,
  CpuIcon,
  HashIcon,
  MicIcon,
  TestTubeIcon,
  UserIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';

// Mock agent data for testing
const MOCK_AGENT_DATA: {
  agent: InferSelectModel<typeof agentsTable>;
  user: InferSelectModel<typeof usersTable>;
  character: InferSelectModel<typeof charactersTable>;
} = {
  agent: {
    id: 'mock-agent-123',
    userId: 'mock-user-456',
    name: 'Marketing Assistant Pro',
    clients: ['twitter'],
    modelProvider: 'openai',
    voiceModel: 'elevenlabs-nova',
    characterId: 'mock-character-789',
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-20'),
  },
  user: {
    id: 'mock-user-456',
    fullName: 'John Doe',
    email: 'john.doe@example.com',
    createdAt: new Date('2023-12-01'),
    emailVerified: true,
    stripeCustomerId: 'cus_mock123',
    plan: 'monthly',
    timezone: 'America/New_York',
    agentLimit: 5,
  },
  character: {
    id: 'mock-character-789',
    adjectives: [
      'Professional',
      'Friendly',
      'Knowledgeable',
      'Enthusiastic',
      'Data-driven',
    ],
    bio: [
      'Experienced marketing professional',
      'Specializes in social media strategy',
      'Data-driven decision maker',
    ],
    knowledge: [
      'Digital marketing',
      'Social media trends',
      'Content creation',
      'Analytics',
    ],
    lore: [
      'Started as a startup marketing intern',
      'Grew multiple brands from zero to thousands of followers',
    ],
    generalStyle: [
      'Professional yet approachable',
      'Uses data to back up claims',
      'Engaging storyteller',
    ],
    chatStyle: ['Concise and clear', 'Uses emojis sparingly', 'Always helpful'],
    postStyle: [
      'Thought-provoking questions',
      'Industry insights',
      'Call-to-action focused',
    ],
    topics: [
      'Marketing',
      'Social Media',
      'Branding',
      'Analytics',
      'Growth Hacking',
    ],
    postExamples: [
      "Just analyzed 1000+ viral posts. Here's what they all have in common 🧵",
      "Your brand isn't what you say it is. It's what your customers say it is. 💭",
      'Stop chasing vanity metrics. Start tracking what actually drives revenue. 📊',
    ],
    plugins: [],
    messageExamples: [],
    systemPrompt:
      'You are a professional marketing assistant focused on helping businesses grow their social media presence through data-driven strategies.',
  },
};

export default function AgentSheet() {
  const { sheetData } = useCollection();

  const [data, setData] = useState<{
    agent: InferSelectModel<typeof agentsTable>;
    user: InferSelectModel<typeof usersTable> | null;
    character: InferSelectModel<typeof charactersTable> | null;
  } | null>(null);
  const [isUsingMockData, setIsUsingMockData] = useState(false);

  useEffect(() => {
    const fetchAgent = async () => {
      if (!sheetData.data?.id) return;
      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        'agent-collection'
      );

      if (error) {
        toast({
          title: 'No agent found',
          description: 'Please try again later',
          variant: 'destructive',
        });
        return;
      }

      setData(data);
      setIsUsingMockData(false);
    };

    if (!isUsingMockData) {
      fetchAgent();
    }
  }, [sheetData.data, isUsingMockData]);

  // TODO: Remove this once agent sheet functionality is enabled
  if (false) {
    return <div></div>;
  }

  const handleUseMockData = () => {
    setData(MOCK_AGENT_DATA);
    setIsUsingMockData(true);
    toast({
      title: 'Mock data loaded',
      description: 'Now viewing agent sheet with mock data',
      variant: 'default',
    });
  };

  const handleUseRealData = () => {
    setIsUsingMockData(false);
    setData(null);
  };

  if (!data) {
    return (
      <div className="flex flex-col gap-4 p-3">
        <div className="flex flex-col gap-2 text-center">
          <p className="text-sm text-gray-500">No agent data available</p>
          <Button
            onClick={handleUseMockData}
            variant="outline"
            className="flex items-center gap-2"
          >
            <TestTubeIcon className="h-4 w-4" />
            View with Mock Data
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-3">
      {/* Mock Data Toggle */}
      {isUsingMockData && (
        <div className="flex items-center justify-between rounded-md border border-orange-200 bg-orange-50 p-2">
          <div className="flex items-center gap-2">
            <TestTubeIcon className="h-4 w-4 text-orange-600" />
            <span className="text-sm font-medium text-orange-800">
              Using Mock Data
            </span>
          </div>
          <Button onClick={handleUseRealData} variant="outline" size="sm">
            Use Real Data
          </Button>
        </div>
      )}

      {/* Agent Header */}
      <div className="flex items-center gap-3 rounded-md border border-gray-200 p-2">
        <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-white p-2">
          <BotIcon className="h-6 w-6 text-gray-700" />
        </div>
        <div className="flex flex-col">
          <p className="text-md font-medium">{data.agent.name}</p>
          <p className="text-sm text-gray-500">Agent ID: {data.agent.id}</p>
        </div>
      </div>

      {/* Agent Details */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarPlusIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Created At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.agent.createdAt.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarArrowUp className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Updated At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.agent.updatedAt.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CpuIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">
                Model Provider
              </h4>
            </div>
            <p className="text-sm text-gray-500">{data.agent.modelProvider}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MicIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Voice Model</h4>
            </div>
            <p className="text-sm text-gray-500">{data.agent.voiceModel}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HashIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Clients</h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.agent.clients?.join(', ') || 'None'}
            </p>
          </div>
        </div>
      </div>

      {/* Owner Information */}
      {data.user && (
        <>
          <div className="border-t border-gray-200 pt-4">
            <h3 className="text-sm font-medium text-gray-900 mb-3">
              Owner Information
            </h3>
            <div className="flex items-center gap-3 rounded-md border border-gray-200 p-2">
              <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-white p-2">
                <p className="text-lg font-medium">
                  {data.user.fullName
                    ?.split(' ')
                    .map((name) => name[0])
                    .join('')}
                </p>
              </div>
              <div className="flex flex-col">
                <p className="text-sm font-medium">{data.user.fullName}</p>
                <p className="text-xs text-gray-500">{data.user.email}</p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Character Information */}
      {data.character && (
        <>
          <div className="border-t border-gray-200 pt-4">
            <h3 className="text-sm font-medium text-gray-900 mb-3">
              Character Information
            </h3>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4 text-gray-800" />
                    <h4 className="text-sm font-medium text-gray-900">
                      Character ID
                    </h4>
                  </div>
                  <p className="text-sm text-gray-500">{data.character.id}</p>
                </div>
              </div>
              {data.character.adjectives &&
                data.character.adjectives.length > 0 && (
                  <div className="flex items-start gap-2">
                    <div className="flex w-full items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-medium text-gray-900">
                          Adjectives
                        </h4>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-500 max-w-48 break-words">
                          {data.character.adjectives.slice(0, 3).join(', ')}
                          {data.character.adjectives.length > 3 && '...'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
