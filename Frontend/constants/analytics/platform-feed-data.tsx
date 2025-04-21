import { FeedItem } from "@/features/analytics-v2/analytics-content";

// Calculate dates for 7, 14, and 30 days ago
const today = new Date();
const sevenDaysAgo = new Date(today);
sevenDaysAgo.setDate(today.getDate() - 7);
const fourteenDaysAgo = new Date(today);
fourteenDaysAgo.setDate(today.getDate() - 14);
const thirtyDaysAgo = new Date(today);
thirtyDaysAgo.setDate(today.getDate() - 30);

// Function to generate random numbers
const random = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

// Function to get a random date within the given periods
const getRandomDate = () => {
  const period = random(1, 3);
  let date;
  
  switch (period) {
    case 1: // 7 days ago
      date = new Date(sevenDaysAgo);
      date.setHours(random(0, 23), random(0, 59), random(0, 59));
      break;
    case 2: // 14 days ago
      date = new Date(fourteenDaysAgo);
      date.setHours(random(0, 23), random(0, 59), random(0, 59));
      break;
    case 3: // 30 days ago
      date = new Date(thirtyDaysAgo);
      date.setHours(random(0, 23), random(0, 59), random(0, 59));
      break;
  }
  
  return date!.toISOString();
};

// Platform-specific usernames
const platformUsers = [
  "@SquibAgent",
  "@TrendAnalyst",
  "@ContentApprover",
  "@AudienceInsight",
  "@CompetitorMirror",
  "@TemplateDesigner",
  "@AgentSwarm",
  "@SquibSupport",
  "@AIEngagement",
  "@SocialScaler"
];

// Customer usernames
const customerUsers = [
  "@TechStartup_CEO",
  "@SocialMediaDir",
  "@MarketingPro",
  "@eCommerce_Lead",
  "@DigitalStrategy",
  "@BrandManager",
  "@ContentCreator",
  "@SaaSFounder",
  "@RetailInnovator",
  "@HealthcareMarketer"
];

// Platform-relevant content aligned with Squib's features
const platformContent = [
  // Agent Swarms related
  "Our Agent Swarm just hit a new milestone: 1,000+ simultaneous engagements across 5 social platforms with 98.7% positive sentiment detection.",
  "Agent Swarms update: New multi-channel coordination feature enables seamless content flow between Twitter, LinkedIn, and Instagram.",
  "Which platform is driving the most engagement for your AI agents? Our latest data shows Instagram leading with 43% higher interaction rates.",
  "Just deployed a new Agent Swarm for a Fortune 500 client, scaling from 100 to 10,000 personalized interactions daily.",
  "How our Agent Swarms adapt to conversation context: New NLP models improve response relevance by 37%.",
  
  // Approve Before Posted related
  "Content approval workflows update: New batch approval feature allows reviewing up to 50 posts simultaneously.",
  "The approval dashboard now includes sentiment analysis predictions to help you gauge potential audience reactions before posting.",
  "New feature: Custom approval rules now let you set specific criteria for automatic content approval based on your brand guidelines.",
  "Content calendar integration now available in the approval workflow, schedule approved posts for optimal engagement times.",
  "Our content approval rate analytics show clients save an average of 15 hours weekly on social media management.",
  
  // Trend Analysis related
  "This week's trend analysis shows sustainability content generating 3x more engagement across B2C brands.",
  "Breaking down Twitter's algorithm changes and how they affect your content visibility - our latest trend report is available now.",
  "Trending hashtags alert: #AIforGood is gaining significant traction in tech circles with 267% week-over-week growth.",
  "Our trend forecasting model predicted 83% of viral content topics last quarter. See how we're improving prediction accuracy.",
  "New viral content pattern identified: Short-form video responses to news events are seeing 5x higher share rates.",
  
  // Know Your Audience related
  "Audience sentiment mapping now shows emotional responses by demographic segments in real-time dashboards.",
  "New audience insight: We're detecting a 28% increase in professional audience engagement with behind-the-scenes content.",
  "Geographic audience distribution update: Your content is resonating most strongly in unexpected markets - see the analysis.",
  "Understanding customer journey touchpoints: Our latest feature maps social interactions to sales pipeline stages.",
  "Audience behavior shifts: Morning engagement rates have increased by 41% in the past month across all industries.",
  
  // Templates related
  "New industry-specific templates added: Healthcare, Fintech, and Sustainable Brands now have dedicated agent templates.",
  "Template performance metrics: Our tech industry templates are generating 47% higher click-through rates than generic approaches.",
  "Customizable template variables now support dynamic content insertion based on audience segments.",
  "Template A/B testing now available: Compare performance across different posting styles while maintaining brand voice.",
  "Seasonal template collection launched for Q4 - holiday engagement strategies optimized for each platform.",
  
  // Mirror Competitors related
  "Competitor analysis shows a shift toward video content among industry leaders - is your strategy aligned?",
  "Our competitor benchmarking tool now tracks response times across platforms - see how your engagement speed compares.",
  "New feature: Competitor content categorization automatically identifies their most successful topics.",
  "Top competitor posting frequency analysis reveals optimal timing patterns you can leverage in your strategy.",
  "Competitive gap analysis identifies content areas with low competition but high audience interest in your sector."
];

// Customer feedback and interaction content
const customerContent = [
  "The Agent Swarm feature has completely transformed our social engagement - we've seen a 215% increase in meaningful conversations.",
  "Loving the new approval workflow! Our team saves hours daily while maintaining complete control over our brand voice.",
  "The trend analysis alerted us to a shifting conversation around our industry that we were able to join early - incredible value.",
  "Our sales team is finally able to connect social engagement to revenue with the audience insights dashboard. Game changer!",
  "The competitor analysis identified a critical gap in our content strategy that we've now addressed with great results.",
  "The industry-specific templates saved us weeks of work and immediately improved our engagement metrics by 73%.",
  "We've increased our content production by 4x while maintaining higher quality thanks to your approval and template systems.",
  "The trend alerts helped us create timely content that generated our highest engagement post of the year.",
  "Our CEO is amazed by the audience insights - we now understand our social followers better than our email subscribers.",
  "The competitor mirroring strategy helped us identify which content types we were underutilizing compared to industry leaders.",
  "Since implementing Agent Swarms, our customer response time has decreased from hours to minutes, with better satisfaction scores.",
  "The template system has maintained our brand voice perfectly across a 6x increase in posting frequency.",
  "We're seeing conversion rates improve by 38% since aligning our content with the trend analysis recommendations.",
  "The audience demographic insights revealed an entirely new market segment we weren't targeting but was highly responsive.",
  "Being able to approve posts before they go live while still maintaining scale has been crucial for our regulated industry."
];

// Generate platform-focused feed items
export const platformFeed: FeedItem[] = Array.from({ length: 50 }, () => {
  // Determine if this is a platform post or customer interaction
  const isPlatformPost = Math.random() > 0.4; // 60% platform, 40% customer
  
  // Determine type with weighted distribution
  let type: "post" | "comment" | "interaction-like" | "interaction-retweet";
  const typeRoll = random(1, 10);
  
  if (typeRoll <= 4) {
    type = "post";
  } else if (typeRoll <= 7) {
    type = "comment";
  } else if (typeRoll <= 9) {
    type = "interaction-like";
  } else {
    type = "interaction-retweet";
  }
  
  const pending = Math.random() > 0.8; // 20% pending, 80% approved
  const createdAt = getRandomDate();
  const updatedAt = createdAt;
  
  // Create the post content
  const post = {
    username: isPlatformPost 
      ? platformUsers[random(0, platformUsers.length - 1)]
      : customerUsers[random(0, customerUsers.length - 1)],
    content: isPlatformPost
      ? platformContent[random(0, platformContent.length - 1)]
      : customerContent[random(0, customerContent.length - 1)],
    likes: random(15, 350),
    comments: random(3, 120),
    retweets: random(5, 180),
    createdAt,
    updatedAt
  };
  
  const feedItem: FeedItem = {
    type,
    pending,
    post,
    createdAt,
    updatedAt
  };
  
  // Add comment for comment type
  if (type === "comment") {
    // If original post is from platform, comment is from customer and vice versa
    feedItem.comment = {
      username: isPlatformPost
        ? customerUsers[random(0, customerUsers.length - 1)]
        : platformUsers[random(0, platformUsers.length - 1)],
      content: isPlatformPost
        ? customerContent[random(0, customerContent.length - 1)]
        : platformContent[random(0, platformContent.length - 1)],
      createdAt,
      updatedAt
    };
  }
  
  return feedItem;
}); 