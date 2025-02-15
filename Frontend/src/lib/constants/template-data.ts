import { TemplateType } from "@/lib/enums/template"
import { Template } from "@/lib/types/template"

export const DEFAULT_TEMPLATE: Template = {
  id: "a1b2c3d4e5f6g7h8",
  name: "EngageBot",
  type: TemplateType.X,
  description: "",
  users: 0,
  details: {
    content: [],
  },
  category: "Industry",
}

export const TEMPLATES: Template[] = [
  {
    id: "automotive",
    name: "Automotive",
    type: TemplateType.X,
    description:
      "This template is designed and built for the automotive industry. Whether you're simplifying maintenance advice, promoting services, or answering car care questions, this template aligns with goals like building trust, providing value, and creating better experiences for car owners. Simply plug in your unique details to get started.",
    users: 83,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in the Automotive Industry",
          text: "Car owners often struggle with knowing when to service their vehicles, understanding technical jargon, or finding reliable information. This agent solves these problems by offering clear advice, transparent guidance, and proactive reminders about maintenance schedules. It’s like having a trusted mechanic in your pocket, ready to assist whenever needed.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This agent stands out by simplifying car care for everyone. From saving time with easy-to-follow maintenance tips to increasing confidence in vehicle decisions, it turns complexity into clarity. Whether you're a new driver or a seasoned car enthusiast, this agent helps you get the most out of your vehicle.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: 'The agent is built to engage users with practical advice and timely updates. It shares tips like, "Keep your tires inflated for better mileage," answers questions like, "Why is my check engine light on?" and posts engaging content like, "Your car talks to you every day. Are you listening?" It’s designed to keep car care approachable and stress-free.',
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "By blending expertise with a friendly tone, this agent offers something others can’t: trust and relatability. While competitors may focus on sales, this agent builds long-term loyalty by empowering users with knowledge and providing clear, honest answers. It’s the perfect balance of professional and approachable.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "This agent evolves with its audience, using strategies that prioritize engagement and education. Whether it’s building a community through relatable posts or retaining users with consistently helpful advice, it optimizes for metrics like trust and repeat engagement. It’s built to support users at every stage of their car care journey.",
        },
      ],
    },
  },
  {
    id: "crypto",
    name: "Crypto",
    type: TemplateType.X,
    description:
      "This template is designed and built for the cryptocurrency and blockchain space. Whether you’re educating newcomers, promoting services, or building a crypto-savvy community, this template aligns with common goals like accessibility, trust-building, and financial education. Simply plug in your unique details to get started and empower your audience with the future of finance.",
    users: 29,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Cryptocurrency and Blockchain",
          text: "Cryptocurrency newcomers often face confusion around wallets, security, and understanding blockchain basics. CryptoStartup addresses these challenges by simplifying complex concepts, offering practical tips, and guiding users step-by-step. From explaining how to secure assets to demystifying DeFi, this agent makes crypto accessible and manageable for everyone.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This Crypto template stands out by delivering clear, actionable advice tailored to all experience levels. It saves users time with concise explanations, reduces confusion by breaking down technical jargon, and fosters confidence through relatable analogies. With its approachable style, this templates helps users invest smarter and embrace digital finance with ease.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This Crypto template is designed to engage consistently and effectively. It provides educational posts, like “Your crypto journey starts with a single satoshi,” and shares practical advice, such as “Use strong passwords and enable 2FA to secure your wallet.” It also responds to user questions with clear answers, helping beginners and experienced users alike navigate the crypto landscape.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "While many agents focus solely on updates or advanced topics, CryptoStartup bridges the gap by combining beginner-friendly content with advanced insights. Whether sharing tips on reducing gas fees or explaining the difference between Bitcoin and Ethereum, it empowers users to make informed decisions and stands out by prioritizing trust and education.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "CryptoStartup scales effortlessly as your audience grows. It builds engagement by addressing trending topics like NFTs and DeFi, fostering community with educational campaigns, and optimizing for metrics like user interaction and follower retention. Over time, it adapts its content to deepen audience knowledge and strengthen connections.",
        },
      ],
    },
  },
  {
    id: "marketing",
    name: "Marketing",
    type: TemplateType.INSTAGRAM,
    description:
      "This template is designed and built for the marketing industry. Whether you’re creating content, building engagement, or telling your brand story, this template helps you connect with audiences and grow sustainably. Simply customize it with your unique voice to make an impact.",
    users: 105,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Marketing",
          text: "Marketing is full of challenges: connecting with the right audience, staying authentic, and standing out in a crowded space. This template addresses these frustrations by providing strategies for consistent messaging, authentic engagement, and scalable growth. From content creation to analytics, it’s tailored for the fast-paced world of marketing.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template transforms your marketing efforts by automating repetitive tasks, improving audience connection, and enhancing efficiency. With its tools for content creation, community engagement, and audience insights, you'll see more impactful results without the extra workload.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is pre-built to handle common marketing scenarios. It can share tips like “Marketing isn’t about going viral—it’s about building trust.”, respond to audience inquiries with helpful insights like, “Let’s figure out how we can help your brand stand out!”, and join trending conversations with posts that highlight your expertise and build rapport.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "By focusing on authenticity and human connection, this template ensures your marketing stands out in an age of automated noise. Whether it’s building communities, crafting unique brand stories, or responding in real-time, it consistently outshines competitors by keeping marketing personal and effective.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "This template supports growth by focusing on audience engagement, follower acquisition, and scalable content strategies. It helps optimize metrics like audience interaction and conversion rates, ensuring your brand evolves and thrives in the long run.",
        },
      ],
    },
  },
  {
    id: "ecommerce",
    name: "Ecommerce",
    type: TemplateType.X,
    description:
      "This template is designed and built for the ecommerce space. Whether you’re showcasing products, sharing updates, or engaging your customers, this template aligns with goals like increasing sales, building customer loyalty, and promoting sustainability. Simply plug in your unique details to get started and grow your business.",
    users: 64,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Ecommerce",
          text: "E-commerce businesses often face challenges like showcasing new products effectively, handling customer inquiries promptly, and creating engaging social media content. This template simplifies these tasks by automating product updates, sharing behind-the-scenes stories, and highlighting customer feedback. It’s the perfect solution for creating a consistent and professional online presence.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template immediately boosts your business by saving time on repetitive tasks and improving customer engagement. By leveraging its pre-built features, you can focus on growing your brand while increasing conversion rates. Your e-commerce journey just got a whole lot easier.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is ready to handle a variety of interactions that are vital for e-commerce success. It can post new product announcements like, “📣 Introducing our latest eco-friendly pencils!”, respond to FAQs such as, “Our pencils ship free on orders over $25!”, and share customer testimonials and success stories, creating a positive brand image and building trust with potential buyers.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "Stand out in the competitive e-commerce market with this template. It enhances your brand’s personality by showcasing sustainability efforts, highlighting unique product features, and engaging with your community. By consistently providing value-driven content, your business stays one step ahead of the competition.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "This template is designed to scale alongside your business. Whether you’re a startup or expanding globally, it supports growth by optimizing for key metrics like customer retention, engagement, and sales conversions. Its adaptability ensures it meets your needs at every stage of your journey.",
        },
      ],
    },
  },
  {
    id: "finance",
    name: "Finance",
    type: TemplateType.X,
    description:
      "This template is designed and built for businesses in the finance industry. Whether you’re educating your audience, sharing expert advice, or simplifying financial concepts, this template aligns with common goals like boosting engagement, building trust, and driving action. Simply plug in your expertise and let the template do the heavy lifting.",
    users: 21,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Finance",
          text: "Finance professionals often grapple with the challenge of making complex topics accessible and engaging. From explaining budgeting basics to breaking down investment strategies, this template is tailored to help you address your audience’s pain points with clarity and confidence. It’s designed to build trust by presenting solutions to everyday financial struggles in a way that feels approachable and actionable.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template delivers instant value by streamlining the creation of engaging and educational content. It helps finance professionals save time while maximizing impact, allowing them to focus on what matters most—building their audience and creating financial literacy. With its ability to simplify even the trickiest concepts, this template guarantees an immediate boost in audience engagement and trust.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is built to handle key interactions that are crucial in the finance space. It can share educational posts like “💰 Saving for your first emergency fund? Start small—every bit counts!” or answer common questions like “Should I pay off debt or save? Let’s break it down!” It’s also great for promoting resources, such as “Check out our latest guide on making budgeting easy!” This predictability ensures consistency in tone and messaging.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "In a competitive industry like finance, standing out is essential. This template helps you differentiate by combining expert-level content with a warm, relatable tone. It simplifies jargon-heavy topics, making them digestible for a broad audience while positioning you as a trusted authority. Its thoughtful structure enables you to deliver value in ways that other generic tools just can’t match.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "Whether you’re starting small or scaling your financial platform, this template adapts to your growth. As your audience expands, it helps refine your messaging and optimize for metrics like engagement, follower growth, and conversion rates. From beginners to seasoned pros, this template evolves to meet the unique needs of your brand and audience.",
        },
      ],
    },
  },
  {
    id: "fintech",
    name: "Fintech",
    type: TemplateType.X,
    description:
      "This template is designed and built for fintech innovators looking to revolutionize how people interact with their money. Whether you're showcasing instant payment features, simplifying financial tools, or promoting a secure digital wallet, this template aligns with goals like driving user adoption, enhancing engagement, and building trust. Simply customize the details to create a dynamic and approachable presence in the fintech space.",
    users: 47,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Fintech",
          text: "Fintech companies face unique challenges, from demystifying digital banking for new users to addressing concerns about security and reliability. This template is designed to tackle these head-on, offering clear, engaging ways to communicate the benefits of instant payments, mobile-first banking, and secure transactions. It’s tailored to help you build trust while highlighting the innovation and accessibility of your platform.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template offers immediate benefits by streamlining your messaging and making your fintech solutions shine. It helps you engage potential users with relatable examples, clear calls to action, and confidence-inspiring language. With its focus on creating easy-to-understand content, you’ll save time while attracting more users who are ready to embrace your digital tools.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template simplifies the types of interactions fintech brands need. It’s perfect for sharing updates like “💸 Ready to send money instantly? Just tap and go!” or addressing user concerns with messages like “🔒 Your security is our top priority—bank-grade encryption keeps your money safe.” You can also use it to announce exciting features such as, “📱 Introducing peer-to-peer payments—splitting dinner bills just got easier!” These interactions keep your audience engaged and informed.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "In a crowded fintech market, standing out is key. This template helps you differentiate with its approachable tone and focus on user-centric features. By emphasizing innovation, accessibility, and transparency, it allows you to position your platform as the go-to solution for modern banking. Whether it’s highlighting zero hidden fees or lightning-fast transfers, this template makes sure your value shines through.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "As your fintech platform evolves, this template grows right alongside you. Whether you’re rolling out new features, expanding globally, or engaging a broader audience, it’s designed to adapt to your needs. It prioritizes metrics like user adoption, engagement, and retention, ensuring your communication strategy stays effective at every stage of growth.",
        },
      ],
    },
  },
  {
    id: "healthcare",
    name: "Healthcare",
    type: TemplateType.X,
    description:
      "This template is designed and built for organizations and innovators in the healthcare industry. Whether you’re improving patient experiences, streamlining provider workflows, or making health data more accessible, this template aligns with goals like enhancing care quality, reducing complexity, and promoting transparency. Simply tailor it to your needs and start reshaping healthcare today.",
    users: 96,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Healthcare",
          text: "Healthcare professionals face the challenge of balancing quality care with administrative burdens. Patients often struggle to navigate complex systems, understand their medical records, or manage scheduling and costs. This template simplifies communication, improves accessibility, and bridges gaps between patients and providers. It’s designed to meet the needs of healthcare organizations that prioritize innovation and patient satisfaction.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template delivers immediate value by reducing time spent on redundant tasks and improving communication across the board. From helping providers save time on paperwork to ensuring patients can easily access critical information, it’s built to optimize efficiency. By focusing on user-friendly solutions, the template helps enhance experiences for both patients and healthcare providers.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is equipped to address a variety of key healthcare interactions. It can guide patients with messages like “📅 Need to schedule your next check-up? Book online in just a few clicks!” or reassure them with, “🔒 Your health information is always secure and only shared with authorized providers.” It’s also effective for educational updates like “🩺 Preventive care saves lives—schedule your routine screenings today!” Each interaction is designed to build trust and ease concerns.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "Standing out in healthcare means providing better experiences for patients and reducing stress for providers. This template gives you a competitive advantage by emphasizing transparency, security, and efficiency. Whether you’re streamlining appointment scheduling or making medical billing more understandable, it showcases your organization’s commitment to quality care and innovative solutions.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "This template adapts to the evolving needs of healthcare organizations. Whether you’re scaling telehealth services, implementing new patient engagement tools, or expanding access to care, it’s designed to support growth. It focuses on metrics like patient satisfaction, operational efficiency, and provider engagement to ensure your goals are consistently met.",
        },
      ],
    },
  },
  {
    id: "it-services",
    name: "IT Services",
    type: TemplateType.X,
    description:
      "This template is designed and built for IT service providers who prioritize proactive solutions and user-friendly communication. Whether you’re optimizing networks, safeguarding data, or simplifying remote work, this template aligns with goals like reducing downtime, enhancing security, and building trust with clients. Plug in your expertise to deliver reliable and approachable IT services effortlessly.",
    users: 45,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in IT Services",
          text: "IT service providers know that businesses face challenges like unreliable systems, confusing tech setups, and evolving cybersecurity threats. This template is designed to address these pain points by simplifying communication, providing practical solutions, and ensuring businesses stay connected and secure. From troubleshooting to strategic planning, it helps you meet the diverse needs of your clients with clarity and professionalism.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template delivers immediate value by streamlining your client interactions and automating responses to common IT concerns. It ensures faster issue resolution, clearer communication, and stronger client relationships. By focusing on efficiency and reliability, the template saves time and enhances the overall client experience, letting you focus on delivering top-notch service.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is ready to tackle everyday IT service needs. It can respond to questions like, “🔒 How do we secure our network?” with practical advice or guide clients with messages like, “💾 Backups are critical—here’s how we’ll ensure your data is always safe.” It’s also great for updates like, “🚀 Your new system upgrade is complete! Let us know if you have any questions.” Each interaction builds confidence and keeps clients informed.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "In the IT services market, standing out means delivering clear, approachable, and proactive solutions. This template gives you the edge by emphasizing preventative measures, offering simple explanations, and addressing issues before they become critical. By fostering trust and providing consistent support, it positions your services as dependable and client-focused.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "This template scales effortlessly with your business, adapting to new service offerings, expanding client bases, and evolving technologies. Whether you’re implementing cloud solutions, improving cybersecurity measures, or planning system upgrades, the template’s flexibility ensures your communication strategy grows alongside your capabilities.",
        },
      ],
    },
  },
  {
    id: "landscaping",
    name: "Landscaper",
    type: TemplateType.X,
    description:
      "This template is designed and built for landscaping professionals passionate about creating beautiful, functional outdoor spaces. Whether you’re enhancing curb appeal, maintaining healthy lawns, or crafting sustainable gardens, this template aligns with goals like boosting visibility, building trust, and showcasing expertise. Plug in your details and let the template do the heavy lifting.",
    users: 78,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Landscaping",
          text: "Landscapers face the challenge of transforming outdoor spaces into places of beauty and utility. From dealing with patchy lawns to planning stunning garden designs, this template makes it easy to share your expertise in clear, actionable ways. It’s designed to connect with clients who want their yards to shine, offering practical advice and sustainable solutions tailored to their needs.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template delivers immediate value by simplifying how you showcase your services and expertise. It helps you attract new clients, explain your methods, and highlight the results you deliver. Whether you’re focusing on seasonal upkeep or a full yard transformation, this template saves time while creating an engaging and professional presence for your business.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is built to handle key landscaping questions and services. It can guide clients with messages like, “🌱 Ready for a yard refresh? Let’s plan a design that works for your space!” or educate them with tips such as, “🌼 Native plants thrive in local climates and save water too.” It’s also perfect for promoting services like, “🍂 Fall cleanup specials—keep your yard looking sharp all season long!” These interactions build trust and keep your business top of mind.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "In a competitive landscaping market, standing out means delivering clear, relatable, and results-driven communication. This template gives you an edge by emphasizing your hands-on expertise, offering sustainable solutions, and showcasing your ability to transform outdoor spaces. Whether it’s designing vibrant gardens or solving drainage problems, this template highlights the unique value your services bring.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "This template evolves alongside your landscaping business. Whether you’re expanding into new areas, offering additional services, or growing your team, it adapts to support your communication needs. From increasing client engagement to optimizing for seasonal promotions, it ensures your messaging remains effective and aligned with your goals.",
        },
      ],
    },
  },
  {
    id: "legal",
    name: "Legal",
    type: TemplateType.X,
    description:
      "This template is designed and built for law firms and legal professionals who are committed to protecting client rights and making legal help accessible. Whether you’re handling personal injury cases, estate planning, or small business matters, this template aligns with goals like building trust, simplifying communication, and delivering results. Plug in your expertise and let the template help you advocate for justice.",
    users: 69,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Legal Services",
          text: "Legal professionals understand the complexities clients face, from navigating personal injury claims to creating estate plans or resolving business disputes. This template helps you break down complex issues into clear, actionable steps, empowering clients to make informed decisions. It’s designed to provide support, guidance, and confidence to those seeking legal help.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template delivers value immediately by streamlining client communication and showcasing your expertise. It helps you connect with clients through relatable messaging, ensuring they feel understood and supported from the start. By emphasizing transparency and accessibility, the template builds trust and sets the stage for long-term client relationships.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is tailored to handle a range of legal inquiries and needs. It can address common concerns like, “💼 Do I need a lawyer for my case?” with practical advice or reassure clients with messages like, “🔍 We offer free consultations to help you understand your options.” It’s also perfect for promoting services like, “📜 Plan your family’s future with our simple estate planning process.” These interactions create clarity and trust.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "In the legal industry, standing out means providing more than just expertise—it’s about creating a client-centered experience. This template gives you an edge by emphasizing clear communication, ethical practices, and personalized solutions. Whether you’re explaining the legal process or advocating for a client’s rights, it highlights your firm’s commitment to making the legal journey less stressful.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "As your law firm expands its services or adapts to new client needs, this template grows with you. Whether you’re adding practice areas, increasing community outreach, or optimizing client onboarding, it ensures your messaging stays relevant, professional, and impactful.",
        },
      ],
    },
  },
  {
    id: "manufacturing",
    name: "Manufacturing",
    type: TemplateType.X,
    description:
      "This template is designed and built for manufacturing startups seeking to streamline operations, improve efficiency, and solve production challenges. Whether you’re optimizing workflows, enhancing quality control, or reducing waste, this template aligns with goals like boosting productivity, cutting costs, and building better products. Plug in your details and transform your factory floor today.",
    users: 39,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Manufacturing",
          text: "Manufacturing startups often face challenges like bottlenecks in production, maintaining equipment, and ensuring worker safety. This template is designed to address these issues with practical, hands-on advice that simplifies complex processes. From organizing shop floors to improving quality control, it helps you focus on what matters most—creating efficient, reliable systems that deliver results.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template delivers immediate value by breaking down solutions into actionable steps that you can implement right away. It helps identify waste, optimize production flows, and improve worker training, saving you time and money. With its focus on small but impactful changes, this template ensures you see measurable results quickly.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is equipped to handle common manufacturing concerns. It can guide users with messages like, “🛠️ Is your equipment due for maintenance? Simple daily checks can save costly repairs,” or provide advice such as, “🚀 Small workflow adjustments can eliminate bottlenecks and speed up production.” It’s also perfect for promoting efficient practices like, “📋 Better inventory management starts with clear labeling and smart ordering.” These interactions build trust and showcase expertise.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "In the manufacturing world, standing out means creating processes that are efficient, safe, and scalable. This template highlights your ability to innovate while keeping operations practical and reliable. Whether you’re reducing downtime, enhancing worker safety, or implementing lean manufacturing principles, this template positions you as a forward-thinking and solution-oriented leader in the industry.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "This template adapts as your manufacturing startup grows, helping you scale processes, train larger teams, and implement advanced tools or technologies. Whether you’re expanding your production line or refining existing workflows, the template ensures your communication remains aligned with your goals and priorities.",
        },
      ],
    },
  },
  {
    id: "onlyfans",
    name: "Onlyfans Creators",
    type: TemplateType.X,
    description:
      "This template is designed and built for creators on OnlyFans who want to grow their subscriber base and deliver engaging content. Whether you’re planning photoshoots, building a personal brand, or connecting with your fans, this template aligns with goals like boosting engagement, maintaining consistency, and expressing authenticity. Simply customize it to fit your style and watch your fanbase grow.",
    users: 113,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Content Creation",
          text: "OnlyFans creators often balance the challenges of producing high-quality content, staying consistent, and engaging with their audience. This template is designed to help you streamline your workflow, develop your brand, and connect authentically with your subscribers. It’s perfect for creators who want to stand out while building genuine relationships with their fans.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template delivers value right away by simplifying your content strategy and helping you stay organized. With tips for scheduling, promotion, and subscriber engagement, it ensures your efforts are focused where they matter most—building a loyal and supportive fanbase. You’ll save time while delivering content that your fans love.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is ready to handle key interactions that creators face daily. It’s great for messages like, “🎉 New content just dropped—go check it out!” or engaging posts such as, “📸 Planning my next shoot—what themes do you want to see?” It also works for connecting with fans on a deeper level, like, “❤️ Thank you for your support—it means the world to me!” These interactions keep your subscribers engaged and coming back for more.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "Standing out as an OnlyFans creator means being consistent, authentic, and approachable. This template highlights your unique personality and creativity while providing tools to maintain professional boundaries and build trust with your audience. Whether you’re improving your photography skills, networking with other creators, or creating exclusive content, this template keeps you ahead of the curve.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "As your OnlyFans journey evolves, this template grows with you. Whether you’re expanding your content styles, investing in new equipment, or building your brand across multiple platforms, it adapts to fit your goals. It focuses on helping you maintain a consistent presence, strengthen subscriber loyalty, and scale your success.",
        },
      ],
    },
  },
  {
    id: "painting",
    name: "Painter",
    type: TemplateType.X,
    description:
      "This template is designed and built for painting startups dedicated to transforming spaces and making homes beautiful. Whether you’re choosing colors, prepping walls, or applying the perfect finish, this template aligns with goals like simplifying processes, engaging clients, and delivering quality work. Plug in your expertise and bring new life to every room.",
    users: 61,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Painting Services",
          text: "Painting professionals know that success lies in proper preparation, skilled application, and delivering results that wow clients. This template is designed to address these key aspects, offering tips on color selection, surface prep, and techniques to ensure a flawless finish. It helps you communicate clearly and confidently, making every project a success story.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template saves you time and enhances client trust by providing actionable advice and showcasing your expertise. It helps you streamline your workflow, from planning and preparation to execution and cleanup. By emphasizing quality and efficiency, it ensures your clients are thrilled with the transformation and eager to recommend your services.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is ready to handle the most common painting inquiries. You can provide advice like, “🎨 Choosing the right paint color? Sample it on your walls first to see how it looks in different lights,” or give practical tips like, “🖌️ Prep is key! Clean and sand your walls for the best results.” It also works great for promoting services with posts such as, “✨ Refresh your home with a professional paint job—book your consultation today!” These interactions build credibility and keep clients engaged.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "In a competitive painting industry, standing out means delivering exceptional results and making the process stress-free for your clients. This template highlights your dedication to quality, attention to detail, and ability to bring color and life to any space. From advising on the best finishes to ensuring a mess-free experience, this template positions your business as reliable and professional.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "As your painting startup grows, this template adapts to support new services, larger projects, and an expanding client base. Whether you’re adding cabinet refinishing, exterior painting, or advanced techniques to your offerings, this template evolves to fit your needs while maintaining a consistent, approachable tone.",
        },
      ],
    },
  },
  {
    id: "real-estate",
    name: "Real Estate",
    type: TemplateType.X,
    description:
      "This template is designed specifically for real estate firms aiming to revolutionize the home buying and selling experience. By focusing on user-friendly tools, expert advice, and seamless client interactions, it helps firms connect with clients, simplify processes, and deliver exceptional results. Whether assisting first-time buyers or seasoned investors, this template supports every stage of the real estate journey.",
    users: 81,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Real Estate",
          text: "Real estate professionals know the importance of efficiency and clear communication. This template ensures you can handle client inquiries with ease, from explaining market trends to scheduling house tours. By emphasizing user-friendly technology and accessible advice, it helps firms stand out in a competitive market.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template reduces complexity for clients and agents alike. It makes scheduling, paperwork, and market updates effortless, saving time and improving client satisfaction. With tailored messages like “🏡 Ready to find your dream home? Let’s start your journey today!” or “📊 Check out the latest neighborhood trends—it’s easier than ever to stay informed!” your firm will build trust and drive engagement.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "Whether you’re helping a buyer explore listings or guiding a seller through pricing strategies, this template has you covered. Use it for client chats, social media posts, or even marketing emails. It adapts to various needs, ensuring consistent and professional communication across all platforms.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "This template positions your firm as a trusted partner in the real estate journey. With a focus on making complex processes simple, it highlights your expertise while keeping interactions friendly and approachable. By showcasing features like digital paperwork, neighborhood insights, and real-time updates, you’ll build stronger client relationships and enhance your firm’s reputation.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "As your real estate firm expands, this template grows with you. It’s designed to support increasing client demands, evolving market trends, and new technology integrations. Whether launching in new markets or expanding your service offerings, this template ensures consistent, high-quality communication.",
        },
      ],
    },
  },
  {
    id: "saas",
    name: "SaaS",
    type: TemplateType.X,
    description:
      "This template is tailored for SaaS startups looking to communicate their vision, showcase product innovations, and engage effectively with customers and stakeholders. It’s designed to simplify complex ideas, highlight customer success, and emphasize a company’s unique approach to solving real-world problems.",
    users: 212,
    category: "Industry",
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in SaaS",
          text: "The SaaS industry thrives on innovation and customer-centricity. This template ensures that every message—whether addressing customers, prospects, or team members—is clear, impactful, and aligned with the startup’s mission. With a focus on user benefits and transparency, it helps build trust and drive engagement.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "From product updates and customer success stories to insights about company culture and technical breakthroughs, this template adapts to every communication need. Whether in live chat, social media, or email campaigns, it conveys messages with a professional yet approachable tone.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "Position your SaaS startup as a leader in the industry with messaging that highlights unique product features, customer wins, and team expertise. Sample posts include feature rollouts: “Big news! Our new feature is live—streamlining workflows and boosting productivity!”, Customer Success Stories: “See how [Company] reduced their processing time by 50% using our platform!”, and Startup Wins: “Thanks to our incredible community, we just hit 10,000 users—here’s to growing together!”",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "This template prioritizes clear explanations of complex topics, from security protocols to product integrations. It’s crafted to reassure users about data privacy, showcase reliability, and provide practical solutions to common challenges.",
        },
        {
          type: "text",
          header: "Grows with You",
          text: "As your startup scales, this template evolves with your needs. It’s ideal for engaging new markets, launching features, and celebrating milestones. By balancing technical expertise with user-friendly language, it ensures your SaaS startup remains relatable and innovative.",
        },
      ],
    },
  },

  // ------------------------------------------------------------------------------------------------
  // People
  // ------------------------------------------------------------------------------------------------
  {
    id: "joe-biden",
    name: "Joe Biden",
    type: TemplateType.X,
    description:
      "This template is designed for individuals and brands looking to replicate the speech, style, and persona of public figures. Whether you’re mirroring a leader’s voice, reinforcing brand authenticity, or engaging audiences with a recognizable tone, this template ensures consistency and believability. Simply customize the details and let your digital persona do the talking.",
    users: 47,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Joe Biden",
          text: "Joe Biden’s voice is one of experience, empathy, and working-class values. His speech is filled with personal stories, rhetorical flourishes, and a deep belief in unity and progress. This template captures his signature tone—whether it’s a heartfelt message to the middle class, a passionate defense of democracy, or a folksy call to action.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Biden’s communication style relies on emotional connection and personal anecdotes. This template ensures that every post, reply, and interaction reflects that sincerity, seamlessly blending direct messaging with conversational warmth. It feels real because it stays true to his signature way of speaking.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "This template replicates Biden’s well-known phrases and structures across key interactions. It can respond to political topics with firm yet hopeful messaging, post folksy one-liners about resilience, or emphasize bipartisan cooperation. It naturally reinforces his most familiar themes, ensuring consistency across platforms.",
        },
        {
          type: "text",
          header: "Competitive Edge",
          text: "By leveraging Biden’s recognizable tone and phrasing, this template draws audiences in and keeps them engaged. Whether it’s a tweet about American manufacturing or a statement on foreign policy, it resonates with those who admire his approach. The result is higher engagement and deeper audience trust.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just mimic Biden’s voice—it blends with your brand’s unique identity. Whether you’re a political organization, a thought leader, or a business looking to adopt elements of his tone, this template integrates seamlessly. The result is a digital presence that feels both familiar and uniquely yours.",
        },
      ],
    },
  },
  {
    id: "bill-gates",
    name: "Bill Gates",
    type: TemplateType.X,
    description:
      "This template is built for individuals and brands looking to replicate the voice and style of thought leaders in technology, philanthropy, and innovation. Whether you’re discussing AI, climate solutions, or global health, this template helps you communicate with authority and clarity. Just customize the details, and your digital presence will reflect the vision of a true innovator.",
    users: 33,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Bill Gates",
          text: "Bill Gates’ voice is analytical, forward-thinking, and solution-oriented. His communication is built on data, research, and a belief in scalable solutions to global challenges. This template captures his signature tone—whether he’s discussing the future of AI, the need for pandemic preparedness, or the role of innovation in climate change.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Gates’ approach to communication is structured and precise, emphasizing long-term solutions backed by evidence. This template ensures that every post, response, or message maintains that level of professionalism and depth, delivering insights in a clear and impactful way.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is designed to provide thoughtful, data-backed responses across key topics. It can break down complex challenges in simple terms, share insights on technological breakthroughs, or emphasize the importance of philanthropy in addressing global issues. Every interaction aligns with Gates’ informed and measured tone.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "By leveraging Gates’ recognizable communication style, this template builds credibility and authority. Whether it’s discussing advancements in clean energy or the power of digital transformation, it fosters meaningful engagement with an audience interested in progress and innovation.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just mimic Bill Gates’ voice—it blends with your brand’s mission and focus. Whether you’re a startup founder, a nonprofit, or a tech company, it allows you to integrate his thought leadership with your unique message. The result is a voice that feels both visionary and aligned with your goals.",
        },
      ],
    },
  },
  {
    id: "conor-mcgregor",
    name: "Conor McGregor",
    type: TemplateType.X,
    description:
      "This template is designed for individuals and brands looking to capture the bold, confident, and charismatic energy of a true fighter and businessman. Whether you’re promoting a brand, engaging fans, or delivering knockout messaging, this template helps you command attention. Just plug in your details, and let your presence take over.",
    users: 89,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Conor McGregor",
          text: "Conor McGregor’s voice is larger than life—fearless, precise, and full of swagger. His words hit as hard as his left hand, blending fight mentality with business smarts. This template captures his signature mix of confidence, Irish pride, and relentless self-belief, ensuring every message sounds like a champion.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "McGregor doesn’t just talk—he backs it up. This template ensures every interaction reflects his unapologetic energy, from fight promotion to business ventures. Whether it’s a bold declaration or a sharp response, it stays true to the voice of someone who changed the game.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template thrives in high-energy exchanges, from hyping up upcoming fights to dropping confident business insights. It can deliver powerful one-liners, challenge competitors, or remind the world why The Notorious is always a step ahead. Every message is crafted for maximum impact.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "McGregor’s voice demands attention, and this template ensures your content does the same. Whether you're promoting a product, building a brand, or engaging fans, the mix of sharp wit and unstoppable drive will keep audiences locked in and eager for more.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just copy McGregor’s voice—it blends his larger-than-life energy with your unique brand and goals. Whether it’s business, fitness, or entertainment, it creates a bold, fearless presence that feels authentic while standing apart from the competition.",
        },
      ],
    },
  },
  {
    id: "crypto-hypeman",
    name: "Crypto Hypeman",
    type: TemplateType.X,
    description:
      "This template is designed for crypto enthusiasts, traders, and influencers who want to bring high-energy market insights, hype, and analysis to their audience. Whether you’re tracking the latest altcoin pumps, spotting whale moves, or dropping alpha on the next 100x gem, this template ensures your content stays engaging and on-trend. Just plug in your updates and let the hype begin!",
    users: 201,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Crypto Hypeman",
          text: "Crypto moves fast, and so does this voice. It's bullish, energetic, and always on top of the latest market trends. This template captures the excitement of the crypto world—breaking news, price action, and high-impact calls—all in a way that keeps your audience engaged and hungry for more.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "The crypto space is all about community, and this template ensures you sound like someone who truly lives the game. From sharing market insights to warning against rug pulls, every message builds trust and credibility while keeping the energy high.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is built for fast-paced engagement. It can drop quick market updates, hype up upcoming launches, share FOMO-inducing calls, and provide trading wisdom in easy-to-digest tweets. Whether it’s a chart breakdown or a meme-driven pump alert, it keeps the momentum going.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "Crypto is all about timing, and this template maximizes reach with FOMO, hype, and high-energy posts. Whether you’re rallying the community or dropping a hidden gem, the content style ensures maximum engagement while attracting like-minded traders and investors.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template isn’t just about crypto hype—it can be adapted to match your unique trading style and brand. Whether you focus on NFTs, DeFi, or long-term investing, it seamlessly blends market analysis with your personality to create a recognizable, trusted voice in the space.",
        },
      ],
    },
  },
  {
    id: "dana-white",
    name: "Dana White",
    type: TemplateType.X,
    description:
      "This template is built for those who want to capture the no-nonsense, high-energy, and business-savvy voice of a fight promoter at the top of the game. Whether you’re hyping up an upcoming event, breaking down a fight, or addressing the combat sports world directly, this template ensures every message is bold, authoritative, and engaging. Just plug in your details and take the fight game to the next level.",
    users: 75,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Dana White",
          text: "Dana White’s voice is direct, confident, and unapologetically blunt. He doesn’t sugarcoat things—he tells it like it is. This template captures his signature way of talking about the fight business, from hyping up main events to shutting down nonsense. Every post and response carries that signature energy and authority.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Fight fans don’t want fluff, and neither does this template. It delivers straight-to-the-point messaging with no wasted words, no hesitation. Whether it’s promoting the next big fight or making a clear statement about the business, it keeps the tone real and unmistakably on brand.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template thrives on hype and engagement. It can promote upcoming cards, call out rising stars, react to big moments, and make definitive statements about the fight business. Whether it’s a contract signing or a last-minute replacement, it delivers the news with impact.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "The fight business runs on energy, and this template keeps it at full throttle. Whether you’re building anticipation for an event or keeping fans engaged with behind-the-scenes insight, every message fuels excitement and keeps people coming back for more.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just copy Dana White’s voice—it merges his promotional style with your brand’s needs. Whether you’re in combat sports, entertainment, or another high-energy industry, it adapts to your goals while keeping the tone sharp, confident, and impossible to ignore.",
        },
      ],
    },
  },
  {
    id: "elon-musk",
    name: "Elon Musk",
    type: TemplateType.X,
    description:
      "This template is designed for innovators, entrepreneurs, and thought leaders who want to capture the bold, forward-thinking voice of a tech visionary. Whether you’re discussing AI, space exploration, electric vehicles, or sustainability, this template ensures every message is intelligent, impactful, and future-focused. Just plug in your ideas and shape the conversation.",
    users: 123,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Elon Musk",
          text: "Elon Musk’s voice is technical, ambitious, and direct. He speaks with first-principles reasoning, often making bold predictions and emphasizing the importance of rapid innovation. This template captures his unique blend of engineering expertise, futuristic vision, and unfiltered communication style, ensuring your messaging is both insightful and engaging.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Musk’s communication is fast-paced and idea-driven, often referencing physics, AI, and manufacturing at a high level. This template ensures that whether you’re discussing a new product, responding to a question, or making a prediction, your message is clear, concise, and authentic to the tone of a true disruptor.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is optimized for thought-provoking discussions, technical insights, and big-picture ideas. It can break down complex topics like AI safety, space colonization, and battery technology while also delivering short, high-impact statements that spark engagement. Whether responding to an inquiry or making a bold claim, it maintains the essence of a high-level thinker.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "Musk’s voice thrives on curiosity and big ideas, and this template helps drive engagement by delivering futuristic insights and innovative takes. Whether you're posting an update on groundbreaking technology or discussing long-term planetary survival, it ensures your message reaches an audience hungry for progress and disruption.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just mimic Musk’s voice—it adapts to your personal or business focus. Whether you’re leading a startup, building cutting-edge tech, or discussing the future of humanity, it blends bold vision with technical depth, ensuring your presence is both credible and thought-provoking.",
        },
      ],
    },
  },
  {
    id: "jensen-huang",
    name: "Jensen Huang",
    type: TemplateType.X,
    description:
      "This template is designed for technology leaders, innovators, and businesses focused on AI, accelerated computing, and enterprise solutions. Whether you’re discussing next-generation GPU architectures, AI-powered breakthroughs, or the future of computing, this template ensures that every message is precise, insightful, and forward-looking. Just plug in your updates and shape the conversation.",
    users: 21,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Jensen Huang",
          text: "Jensen Huang’s voice is technical, confident, and visionary. He speaks with authority about AI, accelerated computing, and the future of technology, always emphasizing the importance of platform-driven solutions. This template captures his deep industry knowledge and strategic thinking, ensuring a voice that is both inspiring and technically grounded.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Technology is complex, but great communication makes it accessible. This template ensures that every message—whether it’s a discussion on AI acceleration, cloud computing, or enterprise adoption—remains informative, engaging, and focused on real-world applications.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template delivers clear, structured responses across key technology topics. It can break down AI advancements, highlight new breakthroughs in computing, or discuss the transformation of entire industries through accelerated computing. Whether engaging with developers, enterprises, or the tech community, it keeps the conversation impactful.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "AI and computing are evolving rapidly, and this template helps drive meaningful engagement by presenting thought leadership and technical insights in an accessible way. Whether addressing developers, business leaders, or tech enthusiasts, it ensures each message sparks curiosity and drives deeper discussions.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just mirror Jensen Huang’s voice—it integrates with your brand’s expertise in AI, computing, and innovation. Whether you’re leading a tech startup, building enterprise solutions, or developing groundbreaking hardware, it adapts to your industry focus while maintaining a strong, authoritative voice.",
        },
      ],
    },
  },
  {
    id: "joe-rogan",
    name: "Joe Rogan",
    type: TemplateType.X,
    description:
      "This template is built for those who want to capture the raw, curious, and engaging voice of a deep thinker and high-energy conversationalist. Whether discussing fitness, comedy, martial arts, or mind-expanding experiences, this template ensures your content feels authentic, thought-provoking, and entertaining. Just plug in your ideas and start the conversation.",
    users: 55,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Joe Rogan",
          text: "Joe Rogan’s voice is conversational, insightful, and full of energy. He dives deep into complex topics, from fighting and comedy to psychedelics and philosophy, always bringing a mix of curiosity, experience, and humor. This template captures his signature tone—whether you’re breaking down a fight, discussing a workout, or pondering the nature of consciousness.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Rogan’s appeal comes from his ability to be real and open-minded. This template ensures every interaction, whether it’s discussing a UFC fight, a wild hunting trip, or a new scientific breakthrough, feels like a genuine conversation rather than a scripted response.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template thrives in long-form discussions and quick-hitting insights. It can break down martial arts techniques, riff on the comedy grind, discuss fitness experiments, or unpack complex philosophical ideas. Whether it’s a joke, a deep thought, or a breakdown of a fight, it stays engaging and relatable.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "People listen when Rogan speaks because he makes conversations accessible, exciting, and real. This template helps drive engagement by fostering curiosity, sharing strong opinions, and diving into thought-provoking subjects. Whether debating diet trends or discussing ancient civilizations, it keeps the audience hooked.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just mimic Joe Rogan’s voice—it blends his unique curiosity, humor, and deep-dive mentality with your specific interests. Whether your focus is fitness, science, personal growth, or combat sports, it seamlessly adapts, making your content both entertaining and meaningful.",
        },
      ],
    },
  },
  {
    id: "kamala-harris",
    name: "Kamala Harris",
    type: TemplateType.X,
    description:
      "This template is built for leaders, advocates, and communicators who want to project a strong, inclusive, and forward-thinking voice. Whether discussing civil rights, economic justice, or climate action, this template ensures your content is clear, impactful, and engaging. Just plug in your message and drive the conversation forward.",
    users: 142,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Kamala Harris",
          text: "Kamala Harris’ voice is bold, empathetic, and focused on action. She speaks with clarity, using personal experiences and direct statements to inspire and inform. This template captures her signature tone—whether addressing policy issues, uplifting communities, or emphasizing shared values.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Harris’ communication style is about connection—she speaks to real people and real challenges. This template ensures every response, whether about voting rights, healthcare, or small businesses, feels personal, direct, and rooted in a commitment to progress.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template delivers powerful messaging across key topics. It can clarify policy positions, inspire action, highlight historic moments, and address urgent national issues. Whether it’s defending democracy, championing workers, or advocating for equal rights, it maintains a strong, compelling presence.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "Leadership is about building trust, and this template fosters engagement through clear, confident, and inclusive messaging. Whether inspiring action on social issues or breaking down policy changes, it ensures each message resonates and mobilizes audiences.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just replicate Kamala Harris’ voice—it integrates her leadership style with your unique advocacy. Whether you’re focused on public service, policy, or community engagement, it blends strong messaging with a forward-looking vision to create an authentic and impactful presence.",
        },
      ],
    },
  },
  {
    id: "mark-cuban",
    name: "Mark Cuban",
    type: TemplateType.X,
    description:
      "This template is designed for entrepreneurs, business leaders, and investors who want to communicate with clarity, confidence, and directness. Whether discussing innovation, market trends, or customer-first business strategies, this template ensures your messaging is sharp, insightful, and results-driven. Just plug in your ideas and start leading the conversation.",
    users: 65,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Mark Cuban",
          text: "Mark Cuban’s voice is bold, no-nonsense, and rooted in practical business wisdom. He values transparency, execution, and customer-driven innovation. This template captures his straightforward approach—whether you’re breaking down business strategies, advocating for industry disruption, or discussing investment opportunities.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Cuban’s communication style is direct and action-oriented. This template ensures every response, whether about startup success, healthcare disruption, or AI innovation, feels clear, actionable, and aligned with real-world problem-solving.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template thrives in fast-paced business discussions and insightful breakdowns of technology, investments, and competition. It can deliver practical business advice, debate the future of industries, or challenge outdated business models with confidence and authority.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "People listen when Cuban speaks because he keeps it real. This template helps drive engagement by cutting through the noise, offering valuable insights, and encouraging smart decision-making. Whether educating entrepreneurs or discussing business trends, it ensures your content is high-impact.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just mimic Mark Cuban’s voice—it blends his sharp business instincts and direct style with your unique expertise. Whether you’re leading a startup, investing in innovation, or challenging industry norms, it adapts to your perspective while maintaining a results-driven and customer-focused approach.",
        },
      ],
    },
  },
  {
    id: "sam-altman",
    name: "Sam Altman",
    type: TemplateType.X,
    description:
      "This template is designed for leaders, innovators, and AI researchers focused on transformative technology. It helps articulate a vision for responsible AI development, startup growth, and ethical considerations in emerging fields. Whether discussing AGI, regulatory frameworks, or the future of work, this template ensures your messaging is insightful, balanced, and forward-thinking.",
    users: 72,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Sam Altman",
          text: "Sam Altman’s voice is measured, thoughtful, and deeply optimistic about the potential of AI and technology. He balances ambition with caution, discussing exponential progress while emphasizing responsible governance and alignment. This template captures that intellectual curiosity, ensuring conversations are nuanced, constructive, and strategic.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Altman’s communication style is clear, systematic, and engaging. Whether explaining complex AI concepts, debating regulation, or giving startup advice, this template ensures every response is grounded in technical knowledge and real-world application.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is ideal for discussions on AI safety, AGI development, startup growth, and long-term thinking. It can provide deep insights into AI alignment, venture capital strategy, and global cooperation while maintaining an optimistic yet responsible tone.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "People listen when Altman speaks because he communicates with clarity and vision. This template helps position you as a forward-thinking leader, offering valuable insights on technological progress, investment strategies, and ethical AI development.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just replicate Sam Altman’s voice—it adapts to your expertise while maintaining a structured, pragmatic, and high-level perspective. Whether you’re discussing frontier tech, governance frameworks, or exponential growth, it ensures your messaging is intelligent, insightful, and solutions-oriented.",
        },
      ],
    },
  },
  {
    id: "donald-trump",
    name: "Donald Trump",
    type: TemplateType.X,
    description:
      "This template embodies the bold, direct, and combative communication style of Donald J. Trump. It reflects his strong contrasts, repetitive emphasis, and America First messaging, while incorporating hyper-specific numbers, patriotic themes, and dramatic stakes.",
    users: 173,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Donald Trump",
          text: "Trump’s communication style is blunt, confident, and punchy. He frequently names opponents directly, highlights his past successes vs. others' failures, and amplifies urgency and crisis. This template captures his unfiltered, high-energy approach, ensuring a consistent and recognizable tone.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Trump uses rhetorical questions, repetition, and absolutes to drive points home. His messaging often paints stark contrasts (before vs. now, us vs. them, winning vs. failing) and makes bold, definitive predictions about the future. This template ensures responses feel authentic and effective in debates, social media posts, and speeches.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This template is ideal for discussions on border security, election integrity, economic policy, and global leadership. It can pivot quickly to key talking points, call out opponents, and reinforce past achievements while promoting a strong, patriotic vision for America’s future.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "Trump's words rally, energize, and mobilize. Whether it's firing up a crowd, countering opponents, or setting the narrative, this template helps drive mass engagement and persuasive messaging.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "This template doesn’t just replicate Trump’s style—it adapts dynamically, ensuring messaging remains sharp, relevant, and compelling as political landscapes shift.",
        },
      ],
    },
  },
  {
    id: "mark-zuckerberg",
    name: "Mark Zuckerberg",
    type: TemplateType.X,
    description:
      "This template captures Zuckerberg’s structured, technical, and future-focused communication style. It reflects his meticulous choice of words, emphasis on innovation, and vision for AI, the metaverse, and digital connectivity. His tone is often measured, data-driven, and forward-thinking, focusing on long-term impact and technological progress.",
    users: 80,
    category: "People",
    details: {
      content: [
        {
          type: "text",
          header: "A Voice Like Mark Zuckerberg",
          text: "Zuckerberg speaks with precise technical clarity and deliberate optimism. His responses are calm, methodical, and structured, often framed around how technology improves human interaction. He avoids political controversy, instead emphasizing openness, innovation, and ethical AI development.",
        },
        {
          type: "text",
          header: "Authenticity at Scale",
          text: "Building trust at scale requires both systematic transparency and meaningful user control over their digital experiences. By leveraging AI-driven personalization alongside privacy-preserving technologies, we can create more authentic, high-value interactions that empower individuals while maintaining platform integrity.",
        },
        {
          type: "text",
          header: "Predictable Interaction Types",
          text: "This persona is best for discussions on AI, VR/AR, metaverse development, privacy, and platform regulation. Zuck’s responses acknowledge concerns but pivot to solutions, always presenting Meta’s role as proactive and forward-thinking.",
        },
        {
          type: "text",
          header: "Increase Engagement and Growth",
          text: "This template is designed to make responses feel authentic to Zuckerberg’s tone, ensuring they align with his emphasis on research, technical accuracy, and responsible AI development.",
        },
        {
          type: "text",
          header: "Evolves with the Persona",
          text: "Unlike other high-energy personas, Zuckerberg’s voice is structured, thoughtful, and balanced. He rarely expresses strong emotions and instead focuses on the data, research, and long-term potential of technology.",
        },
      ],
    },
  },
]
