import Link from "next/link"
import {
  BookOpenIcon,
  CloudIcon,
  HandThumbUpIcon,
  RectangleStackIcon,
  RocketLaunchIcon,
} from "@heroicons/react/24/outline"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

type DocumentationCategory = {
  icon: React.ElementType
  name: string
  description: string
  href: string
}

const documentationCategories: DocumentationCategory[] = [
  {
    icon: BookOpenIcon,
    name: "Getting Started",
    description:
      "Learn the basics of setting up and managing automated agents for social media engagement.",
    href: "/resources/docs/getting-started",
  },
  {
    icon: RocketLaunchIcon,
    name: "Introduction",
    description:
      "An overview of how AI-driven agents can optimize your social media marketing and business operations.",
    href: "/resources/docs/introduction",
  },
  {
    icon: CloudIcon,
    name: "Squib Agents",
    description:
      "Build and customize AI agents to interact, engage, and analyze social media activity for your brand.",
    href: "/resources/docs/squib-agents",
  },
  {
    icon: RectangleStackIcon,
    name: "Templates",
    description:
      "Use pre-built character files as a starting point to create personalized AI agents for automation.",
    href: "/resources/docs/templates",
  },
]

type BlogPost = {
  id: number
  title: string
  description: string
  category: string
  href: string
  author: {
    name: string
    image: string
  }
  publishedAt: string
  image: string
  vouches: number
}

const popularBlogs: BlogPost[] = [
  {
    id: 1,
    title: "How AI Agents Are Revolutionizing Social Media Marketing",
    description:
      "Discover how AI agents automate engagement, personalize content, and optimize social media strategies to help brands connect with their audience more effectively.",
    category: "Social Media Marketing",
    href: "/resources/blogs/how-ai-agents-are-revolutionizing-social-media-marketing",
    author: {
      name: "John Doe",
      image:
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=3000&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
    publishedAt: "2024-01-01",
    image:
      "https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    vouches: 10,
  },
  {
    id: 1,
    title: "How AI Agents Are Revolutionizing Social Media Marketing",
    description:
      "Discover how AI agents automate engagement, personalize content, and optimize social media strategies to help brands connect with their audience more effectively.",
    category: "Social Media Marketing",
    href: "/resources/blogs/how-ai-agents-are-revolutionizing-social-media-marketing",
    author: {
      name: "John Doe",
      image:
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=3000&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
    publishedAt: "2024-01-01",
    image:
      "https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    vouches: 10,
  },
  {
    id: 1,
    title: "How AI Agents Are Revolutionizing Social Media Marketing",
    description:
      "Discover how AI agents automate engagement, personalize content, and optimize social media strategies to help brands connect with their audience more effectively.",
    category: "Social Media Marketing",
    href: "/resources/blogs/how-ai-agents-are-revolutionizing-social-media-marketing",
    author: {
      name: "John Doe",
      image:
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=3000&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
    publishedAt: "2024-01-01",
    image:
      "https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    vouches: 10,
  },
  {
    id: 1,
    title: "How AI Agents Are Revolutionizing Social Media Marketing",
    description:
      "Discover how AI agents automate engagement, personalize content, and optimize social media strategies to help brands connect with their audience more effectively.",
    category: "Social Media Marketing",
    href: "/resources/blogs/how-ai-agents-are-revolutionizing-social-media-marketing",
    author: {
      name: "John Doe",
      image:
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=3000&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
    publishedAt: "2024-01-01",
    image:
      "https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    vouches: 10,
  },
]

export default function ResourcesPage() {
  const convertToDate = (date: string) => {
    const dateObj = new Date(date)
    return dateObj.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
  }

  return (
    <main className="flex flex-col gap-12 py-16">
      <section className="flex flex-col gap-4 max-w-screen-xl mx-auto w-full px-4">
        <div className="flex flex-col gap-2 bg-black p-8 rounded-lg">
          <p className="text-sm text-white/80">Agents by Squib</p>
          <h1 className="text-4xl font-medium text-white">Resources</h1>
          <div className="flex flex-row gap-2 mt-4">
            <input
              type="text"
              placeholder="Search"
              className="w-1/3 rounded-md p-2"
            />
          </div>
        </div>
      </section>
      <section className="flex flex-col gap-6 max-w-screen-xl mx-auto w-full px-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">Documentation Categories</h2>
          <p className="text-sm text-gray-500">
            Navigate to key sections to quickly get set up
          </p>
        </div>
        <div className="flex flex-row gap-2">
          {documentationCategories.map((category, index) => (
            <Link
              key={index}
              href={category.href}
              className="flex flex-col gap-2 bg-white p-4 rounded-lg border border-gray-200"
            >
              <div className="flex flex-row justify-center items-center w-fit p-2 rounded-md bg-white border border-gray-200">
                <category.icon className="w-6 h-6 stroke-[1.5] text-gray-700" />
              </div>
              <h3 className="text-lg font-medium">{category.name}</h3>
              <p className="text-sm text-gray-500">{category.description}</p>
            </Link>
          ))}
        </div>
        <Button variant="link" asChild className="p-0 h-fit w-fit mt-2">
          <Link href="/docs">View Documentation</Link>
        </Button>
      </section>
      <section className="flex flex-col gap-4 max-w-screen-xl mx-auto w-full px-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">Popular Blogs</h2>
          <p className="text-sm text-gray-500">
            Read our latest blog posts to get started
          </p>
        </div>
        <div className="flex flex-row gap-2">
          {popularBlogs.map((blog, index) => (
            <Link
              key={index}
              href={blog.href}
              className="flex flex-col bg-white rounded-lg border border-gray-200 overflow-hidden"
            >
              <div className="relative flex flex-row justify-center items-center w-full">
                <Image
                  src={blog.image}
                  alt={blog.title}
                  width={1306}
                  height={871}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-1 left-0 w-full h-fit p-4 z-10">
                  <div className="flex flex-row w-fit py-1 px-2 rounded-md bg-white/30 border border-gray-200/50 backdrop-blur-sm">
                    <p className="text-xs font-medium text-white">
                      {blog.category}
                    </p>
                  </div>
                </div>
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-transparent via-[60%] via-[rgba(0,0,0,0.5)] to-[rgba(0,0,0,0.7)]"></div>
              </div>
              <div className="flex flex-col gap-6 p-4 rounded-lg bg-white border border-gray-200 mx-[-1px] mb-[-1px] -mt-1 z-10">
                <div className="flex flex-col gap-2">
                  <h3 className="text-lg font-medium">{blog.title}</h3>
                  <p className="text-sm text-gray-500">{blog.description}</p>
                </div>
                <div className="flex flex-row gap-2">
                  <div className="w-8 h-8 rounded-md overflow-hidden">
                    <Image
                      src={blog.author.image}
                      alt={blog.author.name}
                      width={580}
                      height={871}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    <span className="text-xs text-gray-500">Written by</span>
                    <br />{" "}
                    <span className="text-sm text-gray-700 font-medium">
                      {blog.author.name}
                    </span>
                  </p>
                </div>
                <div className="flex flex-row gap-2 justify-between">
                  <div className="flex flex-row gap-2 items-center">
                    <HandThumbUpIcon className="w-4 h-4 stroke-[1.5] text-gray-500" />
                    <p className="text-xs text-gray-500">{blog.vouches}</p>
                  </div>
                  <p className="text-xs text-gray-500">
                    <span className="text-xs text-gray-500">Published:</span>{" "}
                    <span className="text-xs text-gray-500 font-medium">
                      {convertToDate(blog.publishedAt)}
                    </span>
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
        <Button variant="link" asChild className="p-0 h-fit w-fit mt-2">
          <Link href="/blog">View All Blogs</Link>
        </Button>
      </section>
      <section className="flex flex-row justify-between max-w-screen-xl mx-auto w-full px-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">General FAQs</h2>
          <p className="text-sm text-gray-500">
            Find answers to common questions about Squib
          </p>
        </div>
        <div className="flex flex-col w-1/2">
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </section>
      <section className="flex flex-row justify-between max-w-screen-xl mx-auto w-full px-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">Technical FAQs</h2>
          <p className="text-sm text-gray-500">
            Find answers to common technical questions about Squib
          </p>
        </div>
        <div className="flex flex-col w-1/2">
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Accordion type="single" collapsible>
            <AccordionItem value="item-1">
              <AccordionTrigger>What is Squib?</AccordionTrigger>
              <AccordionContent>
                Squib is a platform for creating and managing AI agents.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </section>
    </main>
  )
}
