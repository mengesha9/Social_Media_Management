import { ContentBlock } from "@/lib/types/docs"

export const contentBlocks: ContentBlock[] = [
  {
    id: 1,
    sectionId: 2,
    type: "text",
    contentType: "header-1",
    content: {
      format: "markdown",
      text: "Introduction",
    },
    position: 1,
  },
  {
    id: 2,
    sectionId: 2,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Build your next agent with evals, observability, and replays",
    },
    position: 2,
  },
  {
    id: 3,
    sectionId: 3,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Give us a star on GitHub if you find AgentOps helpful (you may be our 3,000th 😊)",
    },
    position: 2,
  },
  {
    id: 4,
    sectionId: 4,
    type: "text",
    contentType: "header-1",
    content: {
      format: "markdown",
      text: `AgentOps solves what Terminal can't`,
    },
    position: 1,
  },
  {
    id: 5,
    sectionId: 7,
    type: "text",
    contentType: "header-4",
    content: {
      format: "markdown",
      text: `Terminal CAN'T...`,
    },
    position: 1,
  },
  {
    id: 6,
    sectionId: 7,
    type: "list",
    contentType: "list",
    content: {
      ordered: false,
      items: [
        {
          content: "Track agents across executions",
        },
        {
          content: "Parse out LLM completions from output logs",
        },
        {
          content: "Give you insight into what your agents did",
        },
      ],
    },
    position: 2,
  },
  {
    id: 7,
    sectionId: 9,
    type: "text",
    contentType: "header-4",
    content: {
      format: "markdown",
      text: `AgentOps does it all and more...`,
    },
    position: 1,
  },
  {
    id: 8,
    sectionId: 9,
    type: "list",
    contentType: "list",
    content: {
      ordered: false,
      items: [
        {
          content: "Record LLM prompts, completions, & timestamps",
        },
        {
          content: "Log events, calls, and any other agent activity",
        },
        {
          content: "Link agent errors back to their causal event",
        },
      ],
    },
    position: 2,
  },
  {
    id: 9,
    sectionId: 11,
    type: "text",
    contentType: "header-2",
    content: {
      format: "markdown",
      text: "The AgentOps Dashboard",
    },
    position: 1,
  },
  {
    id: 10,
    sectionId: 11,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "With just two lines of code, you can free yourself from the chains of the terminal and, instead, visualize your agents’ behavior in your AgentOps Dashboard. After setting up AgentOps, each execution of your program is recorded as a session and the above data is automatically recorded for you.",
    },
    position: 2,
  },
  {
    id: 11,
    sectionId: 11,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "The examples below were captured with two lines of code.",
    },
    position: 3,
  },
  {
    id: 12,
    sectionId: 13,
    type: "text",
    contentType: "header-3",
    content: {
      format: "markdown",
      text: "Session Drilldown",
    },
    position: 1,
  },
  {
    id: 13,
    sectionId: 13,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Here you will find a list of all of your previously recorded sessions and useful data about each such as total execution time. You also get helpful debugging info such as any SDK versions you were on if you’re building on a supported agent framework like Crew or AutoGen. LLM calls are presented as a familiar chat history view, and charts give you a breakdown of the types of events that were called and how long they took.",
    },
    position: 2,
  },
  {
    id: 14,
    sectionId: 14,
    type: "image",
    contentType: "image",
    content: {
      url: "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?q=80&w=3732&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      alt: "Session Summary",
      caption: "Session Summary",
      width: 1703,
      height: 958,
    },
    position: 1,
  },
  {
    id: 15,
    sectionId: 15,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Find any past sessions from your Session Drawer.",
    },
    position: 1,
  },
  {
    id: 16,
    sectionId: 16,
    type: "image",
    contentType: "image",
    content: {
      url: "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?q=80&w=3732&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      alt: "Session Drawer",
      caption: "Session Drawer",
      width: 1703,
      height: 958,
    },
    position: 1,
  },
  {
    id: 17,
    sectionId: 17,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Most powerful of all is the Session Waterfall. On the left, a time visualization of all your LLM calls, Action events, Tool calls, and Errors. On the right, specific details about the event you’ve selected on the waterfall. For instance the exact prompt and completion for a given LLM call. Most of which has been automatically recorded for you.",
    },
    position: 1,
  },
  {
    id: 18,
    sectionId: 18,
    type: "image",
    contentType: "image",
    content: {
      url: "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?q=80&w=3732&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      alt: "Session Waterfall",
      caption: "Session Waterfall",
      width: 1703,
      height: 958,
    },
    position: 1,
  },
  {
    id: 19,
    sectionId: 20,
    type: "text",
    contentType: "header-3",
    content: {
      format: "markdown",
      text: "Session Overview",
    },
    position: 1,
  },
  {
    id: 20,
    sectionId: 20,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "View a meta-analysis of all of your sessions in a single view.",
    },
    position: 2,
  },
  {
    id: 21,
    sectionId: 21,
    type: "image",
    contentType: "image",
    content: {
      url: "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?q=80&w=3732&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      alt: "Session Overview",
      caption: "Session Overview",
      width: 1703,
      height: 958,
    },
    position: 1,
  },
  {
    id: 22,
    sectionId: 23,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 23,
    sectionId: 23,
    type: "text",
    contentType: "header-1",
    content: {
      format: "markdown",
      text: "Core Concepts",
    },
    position: 2,
  },
  {
    id: 24,
    sectionId: 23,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "An in-depth exploration of the foundational elements and operational dynamics of AgentOps, highlighting its architecture and constituent components.",
    },
    position: 3,
  },
  {
    id: 25,
    sectionId: 25,
    type: "text",
    contentType: "header-2",
    content: {
      format: "markdown",
      text: "The AgentOps SDK Client",
    },
    position: 1,
  },
  {
    id: 26,
    sectionId: 25,
    type: "text",
    contentType: "header-3",
    content: {
      format: "markdown",
      text: "Principles",
    },
    position: 2,
  },
  {
    id: 27,
    sectionId: 25,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "The AgentOps SDK works to provide as much functionality with as little developer implementation as possible. We accomplish this with a few principles.",
    },
    position: 3,
  },
  {
    id: 28,
    sectionId: 25,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Markdown Bullet Points",
    },
    position: 4,
  },
  {
    id: 29,
    sectionId: 27,
    type: "text",
    contentType: "header-3",
    content: {
      format: "markdown",
      text: "Sessions",
    },
    position: 1,
  },
  {
    id: 30,
    sectionId: 27,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "A Session encapsulates a singular execution instance of your workflow, bringing together all agents, LLMs, actions, etc., under one umbrella. Consequently, it is imperative for each event to be associated with a session. The AgentOps dashboard provides detailed insights at the session level, including costs, token counts, errors, and more.",
    },
    position: 2,
  },
  {
    id: 31,
    sectionId: 27,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Sessions possess the following attributes:",
    },
    position: 3,
  },
  {
    id: 32,
    sectionId: 27,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Markdown Bullet Points",
    },
    position: 4,
  },
  {
    id: 33,
    sectionId: 27,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Optionally, sessions may include:",
    },
    position: 5,
  },
  {
    id: 34,
    sectionId: 27,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Markdown Bullet Points",
    },
    position: 6,
  },
  {
    id: 35,
    sectionId: 29,
    type: "text",
    contentType: "header-3",
    content: {
      format: "markdown",
      text: "Session Management",
    },
    position: 1,
  },
  {
    id: 36,
    sectionId: 29,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "AgentOps can exist in one of two states:",
    },
    position: 2,
  },
  {
    id: 37,
    sectionId: 32,
    type: "text",
    contentType: "header-4",
    content: {
      format: "markdown",
      text: "Single Session",
    },
    position: 1,
  },
  {
    id: 38,
    sectionId: 32,
    type: "list",
    contentType: "list",
    content: {
      ordered: false,
      items: [
        {
          content:
            "Only one session exists at a time. All agent usage is synchronous.",
        },
        {
          content:
            "Use cases: Scripting, development, local machine use (browser extensions, web client, etc)",
        },
      ],
    },
    position: 2,
  },
  {
    id: 39,
    sectionId: 34,
    type: "text",
    contentType: "header-4",
    content: {
      format: "markdown",
      text: "Multi-Session",
    },
    position: 1,
  },
  {
    id: 40,
    sectionId: 34,
    type: "text",
    contentType: "list",
    content: {
      ordered: false,
      items: [
        {
          content: "REST server",
        },
        {
          content: "Asynchronous agents",
        },
      ],
    },
    position: 2,
  },
  {
    id: 41,
    sectionId: 35,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "By default, AgentOps operates in single-session mode. All of the base SDK functions work as expected.",
    },
    position: 1,
  },
  {
    id: 42,
    sectionId: 36,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Under the hood, when you only have one session at a time, AgentOps can use functions like agentops.add_tags(...) and know that you want to perform the function on the one and only active session.",
    },
    position: 1,
  },
  {
    id: 43,
    sectionId: 37,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "As soon as you create a second session, AgentOps enters Multi-Session Mode. As long as more than one session is active, the base SDK functions will no longer work.",
    },
    position: 1,
  },
  {
    id: 44,
    sectionId: 39,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 45,
    sectionId: 39,
    type: "text",
    contentType: "header-1",
    content: {
      format: "markdown",
      text: "Examples",
    },
    position: 2,
  },
  {
    id: 46,
    sectionId: 39,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Sample code that you can run!",
    },
    position: 3,
  },
  {
    id: 47,
    sectionId: 40,
    type: "text",
    contentType: "header-2",
    content: {
      format: "markdown",
      text: "Explore our example code to see AgentOps in action!",
    },
    position: 1,
  },
  {
    id: 48,
    sectionId: 41,
    type: "text",
    contentType: "header-3",
    content: {
      format: "markdown",
      text: "Agent Examples",
    },
    position: 2,
  },
  {
    id: 49,
    sectionId: 44,
    type: "text",
    contentType: "header-4",
    content: {
      format: "markdown",
      text: "Crew",
    },
    position: 1,
  },
  {
    id: 50,
    sectionId: 44,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Markdown Bullet Points",
    },
    position: 2,
  },
  {
    id: 51,
    sectionId: 46,
    type: "text",
    contentType: "header-4",
    content: {
      format: "markdown",
      text: "AutoGen",
    },
    position: 1,
  },
  {
    id: 52,
    sectionId: 46,
    type: "text",
    contentType: "paragraph",
    content: {
      format: "markdown",
      text: "Markdown Bullet Points",
    },
    position: 2,
  },
]
