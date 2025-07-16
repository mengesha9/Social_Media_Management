export type PlatformType = "twitter" | "linkedin"

export interface PlatformFieldConfig {
  show: boolean
  label?: string
  placeholder?: string
  description?: string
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
        typicalPostLength: { show: true, label: "Typical Tweet Length" },
        typicalReplyLength: { show: true, label: "Typical Reply Length" },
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
      title: "Basic Information",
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
          label: "Professional Background",
          placeholder: "Your professional background and experience",
        },
        serviceDescription: {
          show: true,
          label: "Services/Products",
          placeholder: "What services or products do you offer?",
        },
        location: { show: true },
        industry: {
          show: true,
          placeholder: "e.g., Technology, Finance, Healthcare",
        },
      },
    },
    goals: {
      title: "Goals",
      description: "Tell us what you want to achieve with your LinkedIn presence.",
      fields: {
        overallGoals: { show: true },
        audienceTarget: {
          show: true,
          label: "Target Professional Audience",
          placeholder:
            "Describe your target professional audience (e.g., CTOs, Marketing Directors, etc.)",
        },
        targetFunnel: {
          show: true,
          label: "Professional Funnel",
          placeholder: "How do you want to move connections through your professional funnel?",
        },
        accountGrowthGoals: {
          show: true,
          label: "LinkedIn Growth Goals",
          placeholder: "What are your LinkedIn connection and engagement goals?",
        },
        productDescription: { show: true },
        productValueProposition: { show: true },
        brandAwarenessFeatures: {
          show: true,
          label: "Professional Brand Features",
          placeholder: "What professional qualities should your LinkedIn presence highlight?",
        },
        additionalGoals: { show: true },
      },
    },
    voice: {
      title: "Voice & Personality",
      description: "Specify the voice and personality of your LinkedIn persona.",
      fields: {
        phrases: { show: true },
        humorScale: { show: true },
        sarcasmScale: { show: false }, // Less appropriate for LinkedIn
        imaginationScale: { show: true },
        optimismScale: { show: true },
        empathyScale: { show: true },
        humilityScale: { show: true },
        languageFormalityScale: { show: true },
        languageConcisionScale: { show: true },
        languageComplexityScale: { show: true },
        languageEmojiScale: { show: false }, // LinkedIn is more professional
        typicalPostLength: { show: true, label: "Typical Post Length" },
        typicalReplyLength: { show: true, label: "Typical Comment Length" },
        additionalVoiceInfo: { show: true },
      },
    },
    references: {
      title: "References",
      description: "Provide some references and context for your LinkedIn persona.",
      fields: {
        mainTwitterAccount: { show: false }, // Not relevant for LinkedIn
        otherTwitterAccounts: { show: false }, // Not relevant for LinkedIn
        linkedinUrl: {
          show: true,
          label: "Your LinkedIn Profile",
          placeholder: "https://linkedin.com/in/yourprofile",
        },
        websites: { show: true },
        referenceFiles: { show: true },
        additionalReferencesInfo: { show: true },
      },
    },
  },
}

export function getPlatformConfig(platform: PlatformType): PlatformConfig {
  return platformConfigs[platform]
}
