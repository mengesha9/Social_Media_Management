import { ApplyActionForm } from "./actions-forms/apply-action"
import { PromptActionForm } from "./actions-forms/prompt-action"
import { ScrapeActionForm } from "./actions-forms/scrape-action"

const jsonData = {
  name: "John Doe",
  email: "john.doe@example.com",
  phone: "+1234567890",
  address: "123 Main St, Anytown, USA",
  city: "Anytown",
  state: "CA",
  zip: "12345",
  country: "United States",
  company: "Tech Corp",
  position: "Software Engineer",
  linkedin: "https://www.linkedin.com/in/john-doe",
  twitter: "https://x.com/john_doe",
  github: "https://github.com/john-doe",
  website: "https://www.john-doe.com",
  bio: "John Doe is a software engineer with a passion for building scalable and efficient systems. He is currently working at Tech Corp and is a member of the OpenAI team.",
  interests: ["software development", "machine learning", "blockchain"],
  skills: ["JavaScript", "Python", "React", "Node.js", "SQL"],
  education: [
    {
      school: "University of Anytown",
      degree: "Bachelor of Science in Computer Science",
      year: "2018-2022",
    },
    {
      school: "Tech University",
      degree: "Master of Science in Artificial Intelligence",
      year: "2022-2024",
    },
  ],
}

export default function AdminGenerateContext() {
  return (
    <div className="grid flex-1 grid-cols-12 gap-3">
      <div className="col-span-6 flex flex-col gap-3 pb-6">
        <ScrapeActionForm />
        <PromptActionForm />
        <ApplyActionForm />
      </div>
      <div className="col-span-6">
        <div className="sticky top-0 flex h-[calc(100vh-8rem)] flex-col gap-3 rounded-md border border-gray-200 bg-white p-3 shadow-sm">
          <pre className="overflow-auto whitespace-pre-wrap text-sm text-gray-800">
            {JSON.stringify(jsonData, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  )
}
