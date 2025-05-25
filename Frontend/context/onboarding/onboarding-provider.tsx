'use client';

import TwitterIcon from '@/components/interface/brand-icons/twitter-icon';
import { updateBusinessGoals } from '@/mutations/admin/collections/updateBusinessGoals';
import { fetchOnboardingProcess } from '@/mutations/onboarding/fetchOnboardingProcess';
import { toast } from '@/utils/toast';
import { InferInsertModel, InferSelectModel } from 'drizzle-orm';
import {
  CalendarArrowDown,
  FlameIcon,
  HeartPulseIcon,
  MessageSquareIcon,
  PencilIcon,
  StoreIcon,
  UserIcon,
} from 'lucide-react';
import { createContext, useContext, useEffect, useState } from 'react';
import {
  businessGoalsTable,
  onboardingProcessTable,
} from '../../../packages/db/src/schema';

export type OnboardingContent = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  slug?: string;
};

type OnboardingItem = {
  step: number;
  title: string;
  description: string;
  content?: OnboardingContent[];
};

const onboardingOutline: OnboardingItem[] = [
  {
    step: 1,
    title: 'Account Setup & Integration',
    description:
      'Connect your social accounts and establish your business presence by setting up integrations and defining your goals.',
    content: [
      {
        icon: TwitterIcon,
        title: 'Twitter Access',
        description:
          'Connect your Twitter account so we can help you create and schedule engaging social media content.',
        slug: 'social-media',
      },
      {
        icon: StoreIcon,
        title: 'Business Goals',
        description:
          'Define your business goals and objectives to help us create content that aligns with your business.',
        slug: 'business-goals',
      },
      {
        icon: FlameIcon,
        title: 'Public Inspiration',
        description:
          'Find inspiration from public sources to help us create content that resonates with your audience.',
        slug: 'public-inspiration',
      },
      {
        icon: CalendarArrowDown,
        title: 'Demo Registration',
        description: 'Register for a demo of the platform to see how it works.',
        slug: 'demo-registration',
      },
    ],
  },
  {
    step: 2,
    title: 'Initial Content Review & Analysis',
    description:
      'First review of your social media performance through comprehensive analysis of posts, engagement, and interaction patterns.',
    content: [
      {
        icon: PencilIcon,
        title: 'Post Review',
        description:
          'Create a custom agent that will help you generate content for your business.',
        slug: 'post-review',
      },
      {
        icon: MessageSquareIcon,
        title: 'Reply Review',
        description:
          'Create a custom agent that will help you generate content for your business.',
        slug: 'reply-review',
      },
      {
        icon: HeartPulseIcon,
        title: 'Interaction Review',
        description:
          'Create a custom agent that will help you generate content for your business.',
        slug: 'interaction-review',
      },
      {
        icon: CalendarArrowDown,
        title: 'Demo Registration',
        description: 'Register for a demo of the platform to see how it works.',
        slug: 'demo-registration',
      },
    ],
  },
  {
    step: 3,
    title: 'Follow-up Review & Strategy Adjustment',
    description:
      'Second round of content review to measure improvements and make necessary adjustments to your content strategy.',
    content: [
      {
        icon: UserIcon,
        title: 'Post Review',
        description:
          'Create a custom agent that will help you generate content for your business.',
        slug: 'post-review',
      },
      {
        icon: UserIcon,
        title: 'Reply Review',
        description:
          'Create a custom agent that will help you generate content for your business.',
        slug: 'reply-review',
      },
      {
        icon: UserIcon,
        title: 'Interaction Review',
        description:
          'Create a custom agent that will help you generate content for your business.',
        slug: 'interaction-review',
      },
      {
        icon: CalendarArrowDown,
        title: 'Demo Registration',
        description: 'Register for a demo of the platform to see how it works.',
        slug: 'demo-registration',
      },
    ],
  },
];

type WeekOneData = Omit<
  InferSelectModel<typeof businessGoalsTable>,
  'id' | 'createdAt' | 'updatedAt'
>;

const defaultWeekOneData: WeekOneData = {
  brandType: '',
  businessName: '',
  businessWebsite: '',
  brandVoice: '',
  vertical: '',
  postLength: '',
  perspective: '',
  targetAudience: '',
  conversionFunnel: '',
  productDescription: '',
  audienceInformation: '',
  pitchDirections: '',
  productExplanation: '',
  agentFocus: '',
  competitor: '',
  contactList: '',
  inspirationWebsites: [],
  inspirationAccounts: [],
};

interface OnboardingContextType {
  // Process management
  userStep: number;
  content: OnboardingItem;
  activeStepSlug: string | undefined;
  setActiveStepSlug: (slug: string) => void;

  // Step one completion
  handleStepOneCompleted: (slug: string, completed: boolean) => void;
  allStepsOneCompleted: boolean;
  stepOneCompletion: {
    socialMedia: boolean;
    businessGoals: boolean;
    publicInspiration: boolean;
  };

  // Authentication
  authenticated: boolean;
  setAuthenticated: (authenticated: boolean) => void;

  // Process and weekly data
  process: InferSelectModel<typeof onboardingProcessTable> | null | undefined;
  weekOneData: WeekOneData | null;
  updateWeekOneData: (
    data: Partial<
      Omit<
        InferSelectModel<typeof businessGoalsTable>,
        'id' | 'createdAt' | 'updatedAt'
      >
    >
  ) => void;
  submitWeekOneData: (data: Partial<WeekOneData>) => Promise<void>;

  // Display business interest
  displayBusinessInterest: boolean;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined
);

export function OnboardingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Process management
  const [userStep, setUserStep] = useState<number>(1);
  const [content, setContent] = useState<OnboardingItem>({
    step: 1,
    title: '',
    description: '',
    content: [],
  });
  const [activeStepSlug, setActiveStepSlug] = useState<string>();

  // Process and weekly data
  const [process, setProcess] = useState<
    InferSelectModel<typeof onboardingProcessTable> | null | undefined
  >();
  const [weekOneData, setWeekOneData] = useState<WeekOneData | null>(
    defaultWeekOneData
  );

  // Display business interest
  const [displayBusinessInterest, setDisplayBusinessInterest] = useState(true);

  // Authentication
  const [authenticated, setAuthenticated] = useState(false);

  // Step one completion
  const [stepOneCompletion, setStepOneCompletion] = useState({
    socialMedia: true,
    businessGoals: true,
    publicInspiration: false,
  });
  const allStepsOneCompleted =
    stepOneCompletion.socialMedia &&
    stepOneCompletion.businessGoals &&
    stepOneCompletion.publicInspiration;

  // Fetch process and weekly data
  useEffect(() => {
    const fetchProcess = async () => {
      const { data, error } = await fetchOnboardingProcess();
      if (error) {
        console.error(error);
      }

      setProcess(data?.process);
      setUserStep(data?.process?.step ?? 1);

      if (data?.businessGoals) {
        updateWeekOneData(data.businessGoals);
        setDisplayBusinessInterest(
          data.process?.displayBusinessInterest ?? true
        );
      }
    };

    fetchProcess();
  }, []);

  // Set content and active step slug
  useEffect(() => {
    const currentWeek = onboardingOutline.find(
      (item) => item.step === userStep
    );
    if (currentWeek) {
      setContent(currentWeek);
      setActiveStepSlug(currentWeek.content?.[0]?.slug);
    }
  }, [userStep]);

  // Set active step slug to demo registration if all steps one are completed
  useEffect(() => {
    if (allStepsOneCompleted && userStep === 1) {
      setActiveStepSlug('demo-registration');
    }
  }, [allStepsOneCompleted, userStep]);

  // Handle step one completion
  const handleStepOneCompleted = (slug: string, completed: boolean) => {
    setStepOneCompletion((prev) => ({
      ...prev,
      [slug]: completed,
    }));
  };

  // Update week one data
  const updateWeekOneData = (data: Partial<WeekOneData>) => {
    setWeekOneData((prev) => {
      if (!prev) {
        return defaultWeekOneData;
      }

      return {
        ...prev,
        ...data,
      };
    });
  };

  // Submit week one data
  const submitWeekOneData = async (data: Partial<WeekOneData>) => {
    const finalBusinessGoals = {
      ...weekOneData,
      ...data,
    } as InferInsertModel<typeof businessGoalsTable>;

    if (!process?.id) {
      console.error('No process ID found');
      return;
    }

    const { error, success } = await updateBusinessGoals(
      process.id,
      finalBusinessGoals
    );

    if (error) {
      console.error(error);
      toast({
        title: 'Failed to create business goals',
        description: error,
        variant: 'destructive',
      });
    }

    if (success) {
      toast({
        title: 'Account Setup & Integration Complete',
        description: 'You can now start using the platform',
      });
    }
  };

  return (
    <OnboardingContext.Provider
      value={{
        // Process management
        userStep,
        content,
        activeStepSlug,
        setActiveStepSlug,

        // Step one completion
        handleStepOneCompleted,
        stepOneCompletion,
        allStepsOneCompleted,

        // Authentication
        authenticated,
        setAuthenticated,

        // Process and weekly data
        process,
        updateWeekOneData,
        weekOneData,
        submitWeekOneData,

        // Display business interest
        displayBusinessInterest,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
