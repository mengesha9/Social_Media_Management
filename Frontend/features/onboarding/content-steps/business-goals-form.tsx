'use client';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useOnboarding } from '@/context/onboarding/onboarding-provider';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { SectionCard } from './section-card';

export const brandPurpose = z.object({
  brandType: z.string(),
  businessName: z.string(),
  businessWebsite: z.string().url().optional(),
  brandVoice: z.string(),
});

export const contentDirection = z.object({
  vertical: z.string(),
  postLength: z.string(),
  perspective: z.string(),
});

export const audienceFunnel = z.object({
  targetAudience: z.string(),
  conversionFunnel: z.string(),
  productDescription: z.string(),
  audienceInformation: z.string(),
  pitchDirections: z.string(),
});

export const productDetails = z.object({
  productExplanation: z.string(),
  agentFocus: z.string(),
});

export const competitorAnalysis = z.object({
  competitor: z.string(),
  contactList: z.string(),
});

export function BusinessGoalsForm() {
  const [formNumber, setFormNumber] = useState(1);
  const { setActiveStepSlug, updateWeekOneData, weekOneData } = useOnboarding();

  const formOne = useForm<z.infer<typeof brandPurpose>>({
    resolver: zodResolver(brandPurpose),
    defaultValues: {
      brandType: weekOneData?.brandType || '',
      businessName: weekOneData?.businessName || '',
      businessWebsite: weekOneData?.businessWebsite || '',
      brandVoice: weekOneData?.brandVoice || '',
    },
  });

  const formTwo = useForm<z.infer<typeof contentDirection>>({
    resolver: zodResolver(contentDirection),
    defaultValues: {
      vertical: weekOneData?.vertical || '',
      postLength: weekOneData?.postLength || '',
      perspective: weekOneData?.perspective || '',
    },
  });

  const formThree = useForm<z.infer<typeof audienceFunnel>>({
    resolver: zodResolver(audienceFunnel),
    defaultValues: {
      targetAudience: weekOneData?.targetAudience || '',
      conversionFunnel: weekOneData?.conversionFunnel || '',
      productDescription: weekOneData?.productDescription || '',
      audienceInformation: weekOneData?.audienceInformation || '',
      pitchDirections: weekOneData?.pitchDirections || '',
    },
  });

  const formFour = useForm<z.infer<typeof productDetails>>({
    resolver: zodResolver(productDetails),
    defaultValues: {
      productExplanation: weekOneData?.productExplanation || '',
      agentFocus: weekOneData?.agentFocus || '',
    },
  });

  const formFive = useForm<z.infer<typeof competitorAnalysis>>({
    resolver: zodResolver(competitorAnalysis),
    defaultValues: {
      competitor: weekOneData?.competitor || '',
      contactList: weekOneData?.contactList || '',
    },
  });

  const onSubmitBrandPurpose = (data: z.infer<typeof brandPurpose>) => {
    console.log(data);

    updateWeekOneData({
      brandType: data.brandType,
      businessName: data.businessName,
      businessWebsite: data.businessWebsite,
      brandVoice: data.brandVoice,
    });
    setFormNumber(2);
  };

  const onSubmitContentDirection = (data: z.infer<typeof contentDirection>) => {
    console.log(data);

    updateWeekOneData({
      vertical: data.vertical,
      postLength: data.postLength,
      perspective: data.perspective,
    });
    setFormNumber(3);
  };

  const onSubmitAudienceFunnel = (data: z.infer<typeof audienceFunnel>) => {
    console.log(data);

    updateWeekOneData({
      targetAudience: data.targetAudience,
      conversionFunnel: data.conversionFunnel,
      productDescription: data.productDescription,
      audienceInformation: data.audienceInformation,
      pitchDirections: data.pitchDirections,
    });
    setFormNumber(4);
  };

  const onSubmitProductDetails = (data: z.infer<typeof productDetails>) => {
    console.log(data);

    updateWeekOneData({
      productExplanation: data.productExplanation,
      agentFocus: data.agentFocus,
    });
    setFormNumber(5);
  };

  const onSubmitCompetitorAnalysis = (
    data: z.infer<typeof competitorAnalysis>
  ) => {
    console.log(data);
    console.log('Done with all forms');

    updateWeekOneData({
      competitor: data.competitor,
      contactList: data.contactList,
    });

    console.log(weekOneData);

    setActiveStepSlug('public-inspiration');
  };

  const renderForm = () => {
    switch (formNumber) {
      case 1:
        return <FormOne formOne={formOne} onSubmit={onSubmitBrandPurpose} />;
      case 2:
        return (
          <FormTwo
            formTwo={formTwo}
            onSubmit={onSubmitContentDirection}
            setFormNumber={setFormNumber}
          />
        );
      case 3:
        return (
          <FormThree
            formThree={formThree}
            onSubmit={onSubmitAudienceFunnel}
            setFormNumber={setFormNumber}
          />
        );
      case 4:
        return (
          <FormFour
            formFour={formFour}
            onSubmit={onSubmitProductDetails}
            setFormNumber={setFormNumber}
          />
        );
      case 5:
        return (
          <FormFive
            formFive={formFive}
            onSubmit={onSubmitCompetitorAnalysis}
            setFormNumber={setFormNumber}
          />
        );
      default:
        return <></>;
    }
  };

  return renderForm();
}

function FormOne({
  formOne,
  onSubmit,
}: {
  formOne: UseFormReturn<z.infer<typeof brandPurpose>>;
  onSubmit: (data: z.infer<typeof brandPurpose>) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <div className="flex flex-col gap-1">
          <h3 className="text-md font-medium">Tell us about your brand</h3>
          <p className="text-sm text-gray-500">
            Let&apos;s start by understanding your brand identity and online
            presence
          </p>
        </div>
      </SectionCard>
      <SectionCard>
        <Form {...formOne}>
          <form
            onSubmit={formOne.handleSubmit(onSubmit)}
            className="space-y-6"
            id="formOne"
          >
            <FormField
              control={formOne.control}
              name="brandType"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Are you building this agent for your personal brand or your
                    business brand?
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Enter your brand type" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formOne.control}
              name="businessName"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    What&apos;s the name of the business we&apos;re creating
                    this for?
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Enter your business name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formOne.control}
              name="businessWebsite"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Could you share the website URL?</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="Enter your business website"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formOne.control}
              name="brandVoice"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Would you say your brand voice is more casual and Gen Z,
                    more professional and traditional, or somewhere in between?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your brand voice"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </SectionCard>
      <div className="flex justify-end">
        <Button type="submit" form="formOne">
          Next
        </Button>
      </div>
    </div>
  );
}

function FormTwo({
  formTwo,
  onSubmit,
  setFormNumber,
}: {
  formTwo: UseFormReturn<z.infer<typeof contentDirection>>;
  onSubmit: (data: z.infer<typeof contentDirection>) => void;
  setFormNumber: (formNumber: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <div className="flex flex-col gap-1">
          <h3 className="text-md font-medium">Content Strategy & Voice</h3>
          <p className="text-sm text-gray-500">
            Help us understand how you want to communicate with your audience
            and shape your social media presence.
          </p>
        </div>
      </SectionCard>
      <SectionCard>
        <Form {...formTwo}>
          <form
            onSubmit={formTwo.handleSubmit(onSubmit)}
            className="space-y-6"
            id="formOne"
          >
            <FormField
              control={formTwo.control}
              name="vertical"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    What specific topics or verticals do you want the agent to
                    talk about on social media?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your vertical"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formTwo.control}
              name="postLength"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Would you prefer short posts, longer story-style posts, or a
                    mix of both?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your post length"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formTwo.control}
              name="perspective"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Should the posts use a first-person voice (&quot;I&quot; /
                    &quot;we&quot;) or keep it third-person and more neutral?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your perspective"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </SectionCard>
      <div className="flex justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={() => setFormNumber(1)}
        >
          Back
        </Button>
        <Button type="submit" form="formOne">
          Next
        </Button>
      </div>
    </div>
  );
}

function FormThree({
  formThree,
  onSubmit,
  setFormNumber,
}: {
  formThree: UseFormReturn<z.infer<typeof audienceFunnel>>;
  onSubmit: (data: z.infer<typeof audienceFunnel>) => void;
  setFormNumber: (formNumber: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <div className="flex flex-col gap-1">
          <h3 className="text-md font-medium">
            Target Audience & Conversion Goals
          </h3>
          <p className="text-sm text-gray-500">
            Help us understand who you want to reach and how you want to convert
            them into customers
          </p>
        </div>
      </SectionCard>
      <SectionCard>
        <Form {...formThree}>
          <form
            onSubmit={formThree.handleSubmit(onSubmit)}
            className="space-y-6"
            id="formOne"
          >
            <FormField
              control={formThree.control}
              name="targetAudience"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Who exactly are you trying to reach on social media?
                    What&apos;s your target audience?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your audience information"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formThree.control}
              name="conversionFunnel"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    What is the ideal conversion funnel for this agent? Should
                    people go to your website, book an appointment, or buy a
                    product?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your conversion funnel"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formThree.control}
              name="productDescription"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Do you have an online product people can buy, or is that
                    coming soon?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your product description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formThree.control}
              name="audienceInformation"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Is the audience for your online product the same as the
                    audience you&apos;re targeting in-person at your clinic?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your audience information"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formThree.control}
              name="pitchDirections"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Do you want the content to lean more toward educating the
                    audience or selling your services (or a balance of both)? If
                    balanced, what&apos;s the split?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your pitch directions"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </SectionCard>
      <div className="flex justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={() => setFormNumber(1)}
        >
          Back
        </Button>
        <Button type="submit" form="formOne">
          Next
        </Button>
      </div>
    </div>
  );
}

function FormFour({
  formFour,
  onSubmit,
  setFormNumber,
}: {
  formFour: UseFormReturn<z.infer<typeof productDetails>>;
  onSubmit: (data: z.infer<typeof productDetails>) => void;
  setFormNumber: (formNumber: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <div className="flex flex-col gap-1">
          <h3 className="text-md font-medium">Online Product Strategy</h3>
          <p className="text-sm text-gray-500">
            Tell us about your online product and how you want to balance
            promoting it with your other services
          </p>
        </div>
      </SectionCard>
      <SectionCard>
        <Form {...formFour}>
          <form
            onSubmit={formFour.handleSubmit(onSubmit)}
            className="space-y-6"
            id="formOne"
          >
            <FormField
              control={formFour.control}
              name="productExplanation"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    What&apos;s the product you&apos;re planning to sell online?
                    Can you walk me through how it works?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your product explanation"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formFour.control}
              name="agentFocus"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Would you like the agent to focus more on promoting
                    in-person services or this new online product? What&apos;s
                    the rough ratio? Or do you want it to be strictly casual?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your agent focus"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </SectionCard>
      <div className="flex justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={() => setFormNumber(1)}
        >
          Back
        </Button>
        <Button type="submit" form="formOne">
          Next
        </Button>
      </div>
    </div>
  );
}

function FormFive({
  formFive,
  onSubmit,
  setFormNumber,
}: {
  formFive: UseFormReturn<z.infer<typeof competitorAnalysis>>;
  onSubmit: (data: z.infer<typeof competitorAnalysis>) => void;
  setFormNumber: (formNumber: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <div className="flex flex-col gap-1">
          <h3 className="text-md font-medium">
            Market Research & Industry Network
          </h3>
          <p className="text-sm text-gray-500">
            Help us understand your competitors and professional network to
            create more informed content
          </p>
        </div>
      </SectionCard>
      <SectionCard>
        <Form {...formFive}>
          <form
            onSubmit={formFive.handleSubmit(onSubmit)}
            className="space-y-6"
            id="formOne"
          >
            <FormField
              control={formFive.control}
              name="competitor"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Are there competitors who are already doing this well? Could
                    you share links to their websites or any contacts you know?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your competitor"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={formFive.control}
              name="contactList"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Do you have a list of contacts or doctors in the industry
                    that we could learn from or incorporate into outreach or
                    content?
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className="h-24 border border-gray-200 shadow-xs"
                      placeholder="Enter your contact list"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </SectionCard>
      <div className="flex justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={() => setFormNumber(4)}
        >
          Back
        </Button>
        <Button type="submit" form="formOne">
          Next
        </Button>
      </div>
    </div>
  );
}
