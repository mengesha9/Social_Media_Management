export type PlatformType = "twitter" | "linkedin"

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
          label: "Typical Tweet Length",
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
        mainTwitterAccount: { show: true, label: "Main X Account" },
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
          label: "Professional Summary",
          placeholder: "Brief professional summary for your LinkedIn presence",
        },
        background: {
          show: true,
          label: "Professional Background & Experience",
          placeholder: "Describe your career journey, key experiences, and professional expertise",
          description: "Detailed overview of your professional experience and career highlights",
        },
        serviceDescription: {
          show: true,
          label: "What specific services, products, or expertise do you offer?",
          placeholder: "I offer...",
          description: "Clear description of your professional offerings or areas of expertise",
        },
        location: {
          show: true,
          placeholder: "San Francisco, CA",
        },
        industry: {
          show: true,
          placeholder: "Technology, Finance, Healthcare, Marketing, Consulting",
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
          label: "Communication Approach",
          placeholder:
            "e.g., Thought leadership, Educational, Conversational, Authoritative, Collaborative",
          description: "How do you prefer to communicate professionally?",
        },
        professionalTone: {
          show: true,
          label: "Professional Tone",
          placeholder:
            "e.g., Expert but approachable, Friendly yet professional, Authoritative, Inspirational",
          description: "What tone do you want to maintain in your professional communications?",
        },
        contentTypes: {
          show: true,
          label: "Preferred Content Types",
          placeholder:
            "e.g., Industry insights, Personal stories, How-to guides, Career advice, Company updates",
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
          show: true,
          label: "Typical Post Length",
          description:
            "Preferred length for your LinkedIn posts (50-750 words, ~200-3000 characters). LinkedIn supports much longer content than Twitter.",
          min: 50,
          max: 750,
          step: 10,
        },
        typicalReplyLength: { show: false },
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
        professionalRoleModels: {
          show: true,
          label: "Professional Role Models",
          placeholder: "e.g., Industry leaders, successful entrepreneurs, respected colleagues",
          description: "Professionals whose communication style or approach you respect",
        },
        industryPublications: {
          show: true,
          label: "Industry Publications & Resources",
          placeholder:
            "e.g., Harvard Business Review, TechCrunch, McKinsey Insights, Industry blogs",
          description: "Publications or resources that influence your professional thinking",
        },
        professionalAssociations: {
          show: true,
          label: "Professional Associations",
          placeholder: "e.g., IEEE, PMI, AMA, Industry-specific organizations",
          description: "Professional organizations or associations you're part of",
        },
        competitorAnalysis: {
          show: true,
          label: "Competitor/Peer Analysis",
          placeholder:
            "e.g., Other professionals in your space, competing companies, industry peers",
          description:
            "Others in your professional space whose content or approach you want to differentiate from",
        },
        websites: {
          show: true,
          label: "Professional Websites & Portfolios",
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
}

export function getPlatformConfig(platform: PlatformType): PlatformConfig {
  return platformConfigs[platform]
}
