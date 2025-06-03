import { db, blogTable } from "@squib/db"

const samplePosts = [
  {
    title: "How to Build a Blog in 3 Hours",
    slug: "build-blog-3-hours",
    content: `
      <h2>Introduction</h2>
      <p>Building a blog doesn't have to take weeks. With the right tools and approach, you can have a fully functional, SEO-optimized blog running in just 3 hours.</p>
      
      <h2>The Tech Stack</h2>
      <p>We'll be using:</p>
      <ul>
        <li>Next.js for the frontend</li>
        <li>Supabase for the database</li>
        <li>Drizzle ORM for type-safe database operations</li>
        <li>Tailwind CSS for styling</li>
      </ul>
      
      <h2>Step 1: Database Schema</h2>
      <p>First, we need to create a simple but effective database schema. Our blog table includes all the essential fields for SEO and content management.</p>
      
      <h2>Step 2: API Layer</h2>
      <p>Next, we create helper functions for fetching and mutating blog data. This keeps our components clean and our data access consistent.</p>
      
      <h2>Step 3: Frontend Components</h2>
      <p>Finally, we build the blog listing page and individual post pages with proper SEO meta tags and schema.org markup.</p>
      
      <h2>Conclusion</h2>
      <p>With this approach, you can have a production-ready blog in just a few hours. The key is to focus on the essentials and avoid over-engineering.</p>
    `,
    excerpt:
      "Learn how to build a fast, SEO-optimized blog in just 3 hours using modern web technologies and best practices.",
    metaTitle: "Build a Blog in 3 Hours | Squib Tutorial",
    metaDescription:
      "Step-by-step guide to building a fast, SEO-optimized blog in just 3 hours using Next.js, Supabase, and modern web technologies.",
    keywords:
      "blog tutorial, Next.js blog, Supabase blog, fast blog development",
    category: "Tutorial",
    tags: "web development, tutorial, Next.js, Supabase",
    isPublished: true,
    publishedAt: new Date("2024-01-15"),
  },
  {
    title: "The Future of AI Agents in Business",
    slug: "future-ai-agents-business",
    content: `
      <h2>The AI Revolution is Here</h2>
      <p>Artificial Intelligence agents are transforming how businesses operate, automate processes, and interact with customers. This isn't science fiction—it's happening right now.</p>
      
      <h2>What Are AI Agents?</h2>
      <p>AI agents are autonomous software programs that can perceive their environment, make decisions, and take actions to achieve specific goals. Unlike traditional software, they can adapt and learn from their experiences.</p>
      
      <h2>Business Applications</h2>
      <h3>Customer Service</h3>
      <p>AI agents can handle customer inquiries 24/7, providing instant responses and escalating complex issues to human agents when necessary.</p>
      
      <h3>Process Automation</h3>
      <p>From data entry to complex workflow management, AI agents can automate repetitive tasks, freeing up human workers for more strategic activities.</p>
      
      <h3>Decision Making</h3>
      <p>Advanced AI agents can analyze vast amounts of data and provide insights that help businesses make better decisions faster.</p>
      
      <h2>The Squib Advantage</h2>
      <p>At Squib, we're building the next generation of AI agents that are not just smart, but also easy to deploy and manage. Our platform makes AI accessible to businesses of all sizes.</p>
      
      <h2>Looking Ahead</h2>
      <p>The future belongs to businesses that can effectively integrate AI agents into their operations. The question isn't whether to adopt AI, but how quickly you can get started.</p>
    `,
    excerpt:
      "Explore how AI agents are revolutionizing business operations and what the future holds for intelligent automation.",
    metaTitle: "The Future of AI Agents in Business | Squib Insights",
    metaDescription:
      "Discover how AI agents are transforming business operations, from customer service to process automation. Learn about the future of intelligent automation.",
    keywords:
      "AI agents, business automation, artificial intelligence, digital transformation",
    category: "AI & Technology",
    tags: "AI, automation, business, technology, future",
    isPublished: true,
    publishedAt: new Date("2024-01-10"),
  },
  {
    title: "Getting Started with Squib: A Complete Guide",
    slug: "getting-started-squib-guide",
    content: `
      <h2>Welcome to Squib</h2>
      <p>Squib is the easiest way to create, deploy, and manage AI agents for your business. This guide will walk you through everything you need to know to get started.</p>
      
      <h2>Creating Your First Agent</h2>
      <p>Getting started with Squib is simple:</p>
      <ol>
        <li>Sign up for a Squib account</li>
        <li>Choose an agent template or start from scratch</li>
        <li>Configure your agent's personality and capabilities</li>
        <li>Deploy and start using your agent</li>
      </ol>
      
      <h2>Agent Templates</h2>
      <p>We offer several pre-built templates to help you get started quickly:</p>
      <ul>
        <li><strong>Customer Support Agent:</strong> Handle customer inquiries and support tickets</li>
        <li><strong>Sales Assistant:</strong> Qualify leads and schedule meetings</li>
        <li><strong>Content Creator:</strong> Generate blog posts, social media content, and more</li>
        <li><strong>Data Analyst:</strong> Analyze data and generate insights</li>
      </ul>
      
      <h2>Customization Options</h2>
      <p>Every Squib agent can be customized to match your brand and business needs:</p>
      <ul>
        <li>Personality and tone of voice</li>
        <li>Knowledge base and training data</li>
        <li>Integration with your existing tools</li>
        <li>Custom workflows and automations</li>
      </ul>
      
      <h2>Best Practices</h2>
      <p>To get the most out of your Squib agents:</p>
      <ul>
        <li>Start with clear, specific goals</li>
        <li>Provide comprehensive training data</li>
        <li>Monitor performance and iterate</li>
        <li>Gather feedback from users</li>
      </ul>
      
      <h2>Next Steps</h2>
      <p>Ready to get started? Sign up for Squib today and create your first AI agent in minutes. Our team is here to help you succeed.</p>
    `,
    excerpt:
      "Everything you need to know to get started with Squib and create your first AI agent.",
    metaTitle: "Getting Started with Squib: Complete Guide | Squib",
    metaDescription:
      "Learn how to create, deploy, and manage AI agents with Squib. Complete beginner's guide with templates, customization options, and best practices.",
    keywords: "Squib guide, AI agent creation, getting started, AI platform",
    category: "Getting Started",
    tags: "Squib, AI agents, tutorial, getting started",
    isPublished: true,
    publishedAt: new Date("2024-01-05"),
  },
]

async function seedBlog() {
  try {
    console.log("Seeding blog posts...")

    for (const post of samplePosts) {
      const [inserted] = await db.insert(blogTable).values(post).returning()
      console.log(`Created post: ${inserted.title}`)
    }

    console.log("Blog seeding completed!")
  } catch (error) {
    console.error("Error seeding blog:", error)
  }
}

// Run the seed function
seedBlog()
