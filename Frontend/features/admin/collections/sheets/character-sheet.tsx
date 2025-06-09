import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useCollection } from "@/context/admin/collection-provider"
import { fetchSheetUser } from "@/mutations/admin/collections/fetchSheetUser"
import { MessageExample } from "@/types/agent"
import { toast } from "@/utils/toast"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import {
  BookOpenIcon,
  BrainIcon,
  HashIcon,
  LightbulbIcon,
  MessageCircleIcon,
  PenToolIcon,
  TagIcon,
  TestTubeIcon,
  UserIcon,
} from "lucide-react"
import { useEffect, useState } from "react"
import CurationCharacter from "../../curation/curation-character"

// Mock character data for testing
const MOCK_CHARACTER_DATA: {
  character: Partial<InferSelectModel<typeof charactersTable>>
} = {
  character: {
    id: "mock-character-456",
    system:
      "You are a creative writing expert who helps people tell better stories and create compelling content. You're warm, encouraging, and always provide practical advice backed by years of experience.",
    bio: [
      "A passionate creative writer with 10+ years of experience",
      "Specializes in storytelling and brand narrative",
      "Has worked with Fortune 500 companies and startups alike",
    ],
    lore: [
      "Started as a freelance writer in college",
      "First viral post got 1M+ views on social media",
      "Helped launch successful campaigns for tech startups",
      "Published author of creative writing guides",
    ],
    adjectives: [
      "Creative",
      "Inspiring",
      "Knowledgeable",
      "Empathetic",
      "Innovative",
    ],
    knowledge: [
      "Content creation and copywriting",
      "Brand storytelling techniques",
      "Digital marketing trends",
      "Creative writing methods",
      "Audience psychology",
    ],
    postExamples: [
      "The best stories aren't told—they're experienced. Here's how to make your audience feel every word 🎭",
      "I used to think writer's block was my enemy. Turns out, it was my greatest teacher. Here's what it taught me about creativity... 💡",
      "Your brand story isn't what you think it is. It's what your customers remember when you're not in the room. ✨",
    ],
    topics: [
      "Creative Writing",
      "Content Strategy",
      "Brand Storytelling",
      "Social Media",
      "Marketing Psychology",
      "Personal Branding",
    ],
    messageExamples: [
      [
        {
          user: "John Doe",
          content: { text: "Hello, how are you?" },
        },
      ],
    ],
    style: {
      all: [
        "Warm and approachable tone",
        "Uses storytelling to convey complex ideas",
        "Balances professionalism with creativity",
        "Encouraging and supportive",
      ],
      chat: [
        "Conversational and friendly",
        "Asks thoughtful follow-up questions",
        "Uses relevant examples and analogies",
        "Provides actionable advice",
      ],
      post: [
        "Engaging hooks that draw readers in",
        "Story-driven content with clear takeaways",
        "Uses emojis strategically for emphasis",
        "Includes calls-to-action that feel natural",
      ],
    },
  },
}

export default function CharacterSheet() {
  const { sheetData } = useCollection()

  const [data, setData] = useState<{
    character: Partial<InferSelectModel<typeof charactersTable>>
  } | null>(null)
  const [isUsingMockData, setIsUsingMockData] = useState(false)

  useEffect(() => {
    const fetchCharacter = async () => {
      if (!sheetData.data?.id) return
      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        "character-collection"
      )

      if (error) {
        toast({
          title: "No character found",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }

      setData(data)
      setIsUsingMockData(false)
    }

    if (!isUsingMockData) {
      fetchCharacter()
    }
  }, [sheetData.data, isUsingMockData])

  const handleUseMockData = () => {
    setData(MOCK_CHARACTER_DATA)
    setIsUsingMockData(true)
    toast({
      title: "Mock data loaded",
      description: "Now viewing character sheet with mock data",
      variant: "default",
    })
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-4 p-3">
        <div className="flex flex-col gap-2 text-center">
          <p className="text-sm text-gray-500">No character data available</p>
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
    )
  }

  const renderArraySection = (
    title: string,
    items: string[],
    icon: React.ReactNode,
    type: "list" | "badges" = "list"
  ) => {
    if (!items || items.length === 0) return null

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <h4 className="text-sm font-medium text-gray-900">{title}</h4>
        </div>
        {type === "badges" ? (
          <div className="flex flex-wrap gap-1">
            {items.map((item, index) => (
              <Badge key={index} variant="secondary" className="text-xs">
                {item}
              </Badge>
            ))}
          </div>
        ) : (
          <ul className="ml-6 space-y-1">
            {items.map((item, index) => (
              <li key={index} className="text-sm text-gray-600">
                • {item}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <div className="flex max-h-[calc(100vh-8rem)] flex-col gap-4 overflow-y-auto p-3">
      {/* Character Header */}
      <div className="flex items-center gap-3 rounded-md border border-gray-200 p-2">
        <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-white p-2">
          <UserIcon className="h-6 w-6 text-gray-700" />
        </div>
        <div className="flex flex-col">
          <p className="text-md font-medium">Character Profile</p>
          <p className="text-sm text-gray-500">ID: {data.character.id}</p>
        </div>
      </div>

      {/* Adjectives */}
      {renderArraySection(
        "Personality Traits",
        data.character.adjectives || [],
        <TagIcon className="h-4 w-4 text-blue-600" />,
        "badges"
      )}

      {/* Bio */}
      {renderArraySection(
        "Biography",
        data.character.bio || [],
        <UserIcon className="h-4 w-4 text-green-600" />
      )}

      {/* Knowledge */}
      {renderArraySection(
        "Knowledge Areas",
        data.character.knowledge || [],
        <BrainIcon className="h-4 w-4 text-purple-600" />
      )}

      {/* Topics */}
      {renderArraySection(
        "Topics of Interest",
        data.character.topics || [],
        <HashIcon className="h-4 w-4 text-indigo-600" />,
        "badges"
      )}

      {/* Lore */}
      {renderArraySection(
        "Background & Lore",
        data.character.lore || [],
        <BookOpenIcon className="h-4 w-4 text-amber-600" />
      )}

      {/* Styles */}
      {renderArraySection(
        "General Communication Style",
        data.character.style?.all || [],
        <MessageCircleIcon className="h-4 w-4 text-cyan-600" />
      )}

      {renderArraySection(
        "Chat Style",
        data.character.style?.chat || [],
        <MessageCircleIcon className="h-4 w-4 text-teal-600" />
      )}

      {renderArraySection(
        "Post Writing Style",
        data.character.style?.post || [],
        <PenToolIcon className="h-4 w-4 text-rose-600" />
      )}

      {/* Post Examples */}
      {data.character.postExamples &&
        data.character.postExamples.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <LightbulbIcon className="h-4 w-4 text-yellow-600" />
              <h4 className="text-sm font-medium text-gray-900">
                Post Examples
              </h4>
            </div>
            <div className="space-y-2">
              {data.character.postExamples.map((example, index) => (
                <div
                  key={index}
                  className="rounded-md border-l-2 border-yellow-400 bg-gray-50 p-2"
                >
                  <p className="text-sm text-gray-700 italic">
                    &ldquo;{example}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Message Examples */}
      {data.character.messageExamples &&
        data.character.messageExamples.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <LightbulbIcon className="h-4 w-4 text-yellow-600" />
              <h4 className="text-sm font-medium text-gray-900">
                Message Examples
              </h4>
            </div>
            <div className="space-y-2">
              {data.character.messageExamples.map(
                (example: MessageExample[], index) => (
                  <div
                    key={index}
                    className="rounded-md border-l-2 border-yellow-400 bg-gray-50 p-2"
                  >
                    <p className="text-sm text-gray-700 italic">
                      &ldquo;{example[0].user}: {example[0].content.text}&rdquo;
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        )}

      {/* System Prompt */}
      {data.character.system && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <BrainIcon className="h-4 w-4 text-red-600" />
            <h4 className="text-sm font-medium text-gray-900">System Prompt</h4>
          </div>
          <div className="rounded-md border border-red-200 bg-red-50 p-3">
            <p className="text-sm text-red-800">{data.character.system}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4">
        <CurationCharacter 
          character={data.character as InferSelectModel<typeof charactersTable>} 
          agents={[]} 
        />
      </div>
    </div>
  )
}
