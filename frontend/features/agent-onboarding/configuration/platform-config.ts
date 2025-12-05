export type PlatformType = "twitter" | "linkedin" | "reddit"

export interface PlatformFieldConfig {
  show: boolean
  label?: string
  placeholder?: string
  description?: string
  min?: number
  max?: number
  step?: number
}

export interface PlatformStepConfig {
  title: string
  description: string
  fields: {
    [key: string]: PlatformFieldConfig
  }
}

export interface PlatformConfig {
  basicInformation: PlatformStepConfig
  goals: PlatformStepConfig
  voice: PlatformStepConfig
  references: PlatformStepConfig
}

export const platformConfigs: Record<PlatformType, PlatformConfig> = {
  twitter: {
    basicInformation: {
      title: "Basic Information",
      description: "Provide some basic information about yourself and your brand for Twitter.",
      fields: {
        personalOrBrand: { show: true },
        name: { show: true },
        shortDescription: { show: true },
        background: { show: true },
        serviceDescription: { show: true },
        location: { show: true },
        industry: { show: true },
      },
    },
    goals: {
      title: "Goals",
      description: "Tell us what you want to achieve with your Twitter presence.",
      fields: {
        overallGoals: { show: true },
        audienceTarget: { show: true },
        targetFunnel: { show: true },
        accountGrowthGoals: { show: true },
        productDescription: { show: true },
        productValueProposition: { show: true },
        brandAwarenessFeatures: { show: true },
        additionalGoals: { show: true },
      },
    },
    voice: {
      title: "Voice & Personality",
      description: "Specify the voice and personality of your Twitter persona.",
      fields: {
        phrases: { show: true },
        humorScale: { show: true },
        sarcasmScale: { show: true },
        imaginationScale: { show: true },
        optimismScale: { show: true },
        empathyScale: { show: true },
        humilityScale: { show: true },
        languageFormalityScale: { show: true },
        languageConcisionScale: { show: true },
        languageComplexityScale: { show: true },
        languageEmojiScale: { show: true },
        typicalPostLength: {
          show: true,
          label: "Typical Post Length",
          description: "Length in words for your tweets (8-70 words, ~32-280 characters)",
          min: 8,
          max: 70,
          step: 2,
        },
        typicalReplyLength: {
          show: true,
          label: "Typical Reply Length",
          description: "Length in words for your replies (8-70 words, ~32-280 characters)",
          min: 8,
          max: 70,
          step: 2,
        },
        additionalVoiceInfo: { show: true },
      },
    },
    references: {
      title: "References",
      description: "Provide some references and context for your Twitter persona.",
      fields: {
        mainTwitterAccount: {
          show: true,
          label:
            "If you already have content, enter your X username and your agent will use your posts as content. ( Enter X handle without '@')",
        },
        otherTwitterAccounts: { show: true, label: "Other X Accounts" },
        linkedinUrl: { show: true },
        websites: { show: true },
        referenceFiles: { show: true },
        additionalReferencesInfo: { show: true },
      },
    },
  },
  linkedin: {
    basicInformation: {
      title: "Professional Information",
      description: "Provide some basic information about yourself and your brand for LinkedIn.",
      fields: {
        personalOrBrand: { show: true },
        name: { show: true },
        shortDescription: {
          show: true,
          label: "In 1-3 sentences, what do you do?",
          placeholder: "Brief professional summary for your LinkedIn presence",
        },
        background: {
          show: true,
          label: "Briefly, what is your background?",
          placeholder: "Describe your career journey, key experiences, and professional expertise",
          description: "Detailed overview of your professional experience and career highlights",
        },
        serviceDescription: {
          show: true,
          label: "What specific services, products, or expertise do you offer?",
          placeholder: "Describe your services, products, or expertise",
          description: "Clear description of your professional offerings or areas of expertise",
        },
        location: {
          show: true,
          placeholder: "New York City",
        },
        industry: {
          show: true,
          placeholder: "Medical Technology",
          description: "Your primary industry or field of expertise",
        },
        professionalTitle: {
          show: true,
          label: "Current Professional Title",
          placeholder: "Senior Product Manager, Founder & CEO, Marketing Director",
          description: "Your current job title or professional role",
        },
        companyOrOrganization: {
          show: true,
          label: "Current Company/Organization",
          placeholder: "Google, Microsoft, Self-employed, Freelancer",
          description: "Where you currently work or your professional affiliation",
        },
        yearsOfExperience: {
          show: true,
          label: "Years of Experience",
          placeholder: "5+ years, 10+ years, 15+ years",
          description: "Your level of professional experience in your field",
        },
      },
    },
    goals: {
      title: "Professional Goals & Strategy",
      description: "Define your LinkedIn strategy and professional objectives.",
      fields: {
        overallGoals: {
          show: true,
          label: "Professional Goals",
          description: "What do you want to achieve professionally through LinkedIn?",
        },
        audienceTarget: {
          show: true,
          label: "Target Professional Audience",
          placeholder:
            "e.g., CTOs, Marketing Directors, Fellow Engineers, Industry Peers, Potential Clients",
          description: "Who are you trying to reach and engage with on LinkedIn?",
        },
        thoughtLeadershipFocus: {
          show: true,
          label: "Thought Leadership Focus Areas",
          placeholder:
            "e.g., AI/ML trends, Digital transformation, Leadership insights, Industry analysis",
          description: "What topics do you want to be known for and share insights about?",
        },
        professionalObjectives: {
          show: true,
          label: "Professional Objectives",
          placeholder:
            "e.g., Build personal brand, Generate leads, Network with peers, Share knowledge",
          description: "What specific professional outcomes are you seeking?",
        },
        contentStrategy: {
          show: true,
          label: "Content Strategy",
          placeholder:
            "e.g., Share industry insights, Personal experiences, Educational content, Company updates",
          description: "What type of content do you want to focus on sharing?",
        },
        targetFunnel: {
          show: true,
          label: "Professional Engagement Funnel",
          placeholder:
            "How do you want to move connections through your professional relationship funnel?",
          description:
            "Your strategy for converting connections into meaningful professional relationships",
        },
        accountGrowthGoals: {
          show: true,
          label: "LinkedIn Growth Goals",
          placeholder:
            "e.g., Reach 5k followers, 100 post engagements, 50 meaningful connections monthly",
          description: "Specific metrics and growth targets for your LinkedIn presence",
        },
        productDescription: {
          show: true,
          label: "Professional Offerings",
          description: "Products, services, or professional value you provide",
        },
        productValueProposition: {
          show: true,
          label: "Unique Value Proposition",
          description: "What makes your professional approach or offerings unique?",
        },
        brandAwarenessFeatures: {
          show: true,
          label: "Professional Brand Qualities",
          placeholder: "e.g., Innovation, Reliability, Expertise, Mentorship, Strategic thinking",
          description: "What professional qualities should your LinkedIn presence highlight?",
        },
        additionalGoals: {
          show: true,
          label: "Additional Professional Goals",
          description: "Any other professional objectives or aspirations",
        },
      },
    },
    voice: {
      title: "Professional Voice & Communication Style",
      description: "Define how you communicate and engage professionally on LinkedIn.",
      fields: {
        // Professional communication style
        communicationApproach: {
          show: true,
          label: "How do you want to communicate?",
          placeholder:
            "I want to be a thought leader who provides advice on tachtical entrepreneurship and ...",
          description: "How do you prefer to communicate professionally?",
        },
        professionalTone: {
          show: true,
          label: "What tone do you want to maintain in your professional communications?",
          placeholder:
            "I want to be a thought leader who provides advice on tachtical entrepreneurship and ...",
          description: "What tone do you want to maintain in your professional communications?",
        },
        contentTypes: {
          show: true,
          label: "What types of content do you prefer to share?",
          placeholder:
            "I want to share industry insights, personal stories, how-to guides, career advice, and company updates.",
          description: "What types of content do you prefer to share?",
        },
        phrases: {
          show: true,
          label: "Professional Phrases & Terminology",
          description: "Industry-specific terms, catchphrases, or professional expressions you use",
        },
        humorScale: {
          show: true,
          label: "Professional Humor",
          description:
            "How much appropriate professional humor do you include? (0 = strictly serious, 100 = frequently uses professional humor)",
        },
        sarcasmScale: { show: false },
        imaginationScale: {
          show: true,
          label: "Creative Thinking",
          description:
            "How creative and innovative are your professional insights? (0 = fact-based only, 100 = highly creative and visionary)",
        },
        optimismScale: {
          show: true,
          label: "Professional Optimism",
          description:
            "How optimistic and positive is your professional outlook? (0 = realistic/cautious, 100 = highly optimistic)",
        },
        empathyScale: {
          show: true,
          label: "Empathy & Understanding",
          description:
            "How empathetic and understanding are you in professional contexts? (0 = objective/analytical, 100 = highly empathetic)",
        },
        humilityScale: {
          show: true,
          label: "Professional Humility",
          description:
            "How humble vs confident are you in sharing expertise? (0 = very confident/assertive, 100 = humble and modest)",
        },
        // Professional language characteristics
        languageFormalityScale: {
          show: true,
          label: "Professional Formality",
          description:
            "How formal is your professional communication style? (0 = casual professional, 100 = highly formal)",
        },
        languageConcisionScale: {
          show: true,
          label: "Communication Concision",
          description:
            "How concise vs detailed are your communications? (0 = comprehensive/detailed, 100 = brief and to-the-point)",
        },
        languageComplexityScale: {
          show: true,
          label: "Technical Complexity",
          description:
            "How technical or complex is your professional communication? (0 = simple/accessible, 100 = highly technical)",
        },
        languageEmojiScale: { show: false },
        typicalPostLength: {
          show: false,
        },
        typicalReplyLength: {
          show: true,
          label: "Typical Reply Length",
          description:
            "Length in words for your LinkedIn replies (15-200 words, ~75-1000 characters)",
          min: 15,
          max: 200,
          step: 5,
        },
        commentStyle: {
          show: true,
          label: "Comment Engagement Style",
          placeholder:
            "e.g., Thoughtful responses, Brief acknowledgments, Detailed insights, Questions to spark discussion",
          description: "How do you prefer to engage in comments on others' posts?",
        },
        storytellingApproach: {
          show: true,
          label: "Storytelling Approach",
          placeholder: "e.g., Personal anecdotes, Case studies, Lessons learned, Industry examples",
          description: "How do you incorporate storytelling into your professional content?",
        },
        thoughtLeadershipStyle: {
          show: true,
          label: "Thought Leadership Style",
          placeholder:
            "e.g., Predictive insights, Trend analysis, Best practices, Industry commentary",
          description: "What's your approach to sharing thought leadership content?",
        },
        additionalVoiceInfo: {
          show: true,
          label: "Additional Communication Details",
          description: "Any other important aspects of your professional communication style",
        },
      },
    },
    references: {
      title: "Professional References & Context",
      description:
        "Provide professional references and context to help shape your LinkedIn persona.",
      fields: {
        mainTwitterAccount: { show: false },
        otherTwitterAccounts: { show: false },
        linkedinUrl: {
          show: true,
          label: "What is your LinkedIn Profile URL?",
          placeholder: "https://linkedin.com/in/yourprofile",
          description: "Your existing LinkedIn profile URL for reference",
        },
        linkedinInfluencers: {
          show: true,
          label: "LinkedIn Influencers You Admire",
          placeholder: "e.g., Simon Sinek, Brené Brown, Gary Vaynerchuk, Reid Hoffman",
          description: "LinkedIn thought leaders whose style or content you admire",
        },
        peopleToEmulate: {
          show: true,
          label: "Professional Role Models",
          placeholder: "e.g., Industry leaders, successful entrepreneurs, respected colleagues",
          description: "Professionals whose communication style or approach you respect",
        },
        competitors: {
          show: true,
          label: "Competitors",
          placeholder:
            "e.g., Other professionals in your space, competing companies, industry peers",
          description:
            "Others in your professional space whose content or approach you want to differentiate from",
        },
        otherWebsites: {
          show: true,
          label: "Other Websites & Portfolios",
          description:
            "Your website, company site, portfolio, or other professional online presence",
        },
        referenceFiles: {
          show: true,
          label: "Professional Documents",
          description: "Resume, portfolio pieces, case studies, or other professional documents",
        },
        additionalReferencesInfo: {
          show: true,
          label: "Additional Professional Context",
          description: "Any other professional context, achievements, or reference points",
        },
      },
    },
  },
  reddit: {
    basicInformation: {
      title: "Basic Information",
      description: "Provide basic information about yourself for Reddit.",
      fields: {
        personalOrBrand: { show: true },
        name: { show: true },
        shortDescription: {
          show: true,
          label: "In 1-3 sentences, what are you about?",
          placeholder: "Brief description of your interests and expertise",
        },
        background: {
          show: true,
          label: "What's your background?",
          placeholder:
            "Share your experience, hobbies, and what makes you knowledgeable in your areas",
        },
        serviceDescription: { show: false },
        location: { show: false },
        industry: {
          show: true,
          label: "Primary Interests",
          placeholder: "Technology, Gaming, Science, etc.",
          description: "Main topics you're interested in discussing",
        },
      },
    },
    goals: {
      title: "Reddit Goals",
      description: "What do you want to achieve on Reddit?",
      fields: {
        overallGoals: {
          show: true,
          label: "Community Goals",
          placeholder: "Build karma, share knowledge, engage in discussions, help others",
          description: "What do you want to accomplish on Reddit?",
        },
        audienceTarget: {
          show: true,
          label: "Target Communities",
          placeholder: "r/technology, r/programming, r/startups",
          description: "Which subreddits do you want to be active in?",
        },
        targetFunnel: { show: false },
        accountGrowthGoals: {
          show: true,
          label: "Karma Goals",
          placeholder: "1000 karma in 3 months, become recognized contributor",
          description: "What karma or reputation goals do you have?",
        },
        productDescription: { show: false },
        productValueProposition: { show: false },
        brandAwarenessFeatures: {
          show: true,
          label: "Contribution Style",
          placeholder: "Helpful, informative, discussion-starter, resource-sharer",
          description: "How do you want to contribute to communities?",
        },
        additionalGoals: {
          show: true,
          label: "Additional Goals",
          description: "Any other objectives for your Reddit presence",
        },
      },
    },
    voice: {
      title: "Reddit Voice & Style",
      description: "Define your communication style on Reddit.",
      fields: {
        phrases: {
          show: true,
          label: "Common Phrases",
          placeholder: "IMHO, TL;DR, This is the way",
          description: "Reddit phrases or expressions you use",
        },
        humorScale: {
          show: true,
          label: "Humor Level",
          description: "How much humor in your comments? (0 = serious, 100 = very humorous)",
        },
        sarcasmScale: {
          show: true,
          label: "Sarcasm Level",
          description: "How sarcastic are you? (0 = never, 100 = frequently)",
        },
        imaginationScale: { show: false },
        optimismScale: {
          show: true,
          label: "Positivity",
          description: "How positive are your contributions? (0 = critical, 100 = very positive)",
        },
        empathyScale: {
          show: true,
          label: "Helpfulness",
          description: "How helpful and supportive are you? (0 = blunt, 100 = very supportive)",
        },
        humilityScale: {
          show: true,
          label: "Humility",
          description: "How humble are you? (0 = confident, 100 = very modest)",
        },
        languageFormalityScale: {
          show: true,
          label: "Formality",
          description: "How formal is your language? (0 = very casual, 100 = formal)",
        },
        languageConcisionScale: {
          show: true,
          label: "Comment Length",
          description: "How concise are you? (0 = detailed, 100 = brief)",
        },
        languageComplexityScale: { show: false },
        languageEmojiScale: { show: false },
        typicalPostLength: {
          show: true,
          label: "Typical Comment Length",
          description: "Length in words for your comments (10-100 words)",
          min: 10,
          max: 100,
          step: 5,
        },
        typicalReplyLength: {
          show: true,
          label: "Typical Reply Length",
          description: "Length in words for replies (5-50 words)",
          min: 5,
          max: 50,
          step: 5,
        },
        additionalVoiceInfo: {
          show: true,
          label: "Additional Style Notes",
          description: "Any other aspects of how you communicate on Reddit",
        },
      },
    },
    references: {
      title: "References",
      description: "Provide references for your Reddit persona.",
      fields: {
        mainTwitterAccount: { show: false },
        otherTwitterAccounts: { show: false },
        linkedinUrl: { show: false },
        websites: {
          show: true,
          label: "Relevant Websites",
          placeholder: "Blogs, portfolios, or resources you reference",
          description: "Websites that inform your expertise",
        },
        referenceFiles: {
          show: true,
          label: "Reference Documents",
          description: "Upload documents that represent your knowledge or interests",
        },
        additionalReferencesInfo: {
          show: true,
          label: "Additional Context",
          description: "Any other information to shape your Reddit persona",
        },
      },
    },
  },
}

export function getPlatformConfig(platform: PlatformType): PlatformConfig {
  return platformConfigs[platform]
}
