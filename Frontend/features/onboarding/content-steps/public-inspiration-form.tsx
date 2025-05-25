import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { useOnboarding } from '@/context/onboarding/onboarding-provider';
import InputCollection from '@/features/build/interface/steps/inputs/input-collection';
import { zodResolver } from '@hookform/resolvers/zod';
import { UploadIcon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { SectionCard } from './section-card';

export const inspirationSchema = z.object({
  websiteInspiration: z.array(z.string()).min(1),
  twitterInspiration: z.array(z.string()).min(1),
  uploadedFiles: z.array(z.instanceof(File)),
});

type FormValues = z.infer<typeof inspirationSchema>;

export function PublicInspirationForm() {
  const [isLoading, setIsLoading] = useState(false);
  const {
    handleStepOneCompleted,
    submitWeekOneData,
    weekOneData,
  } = useOnboarding();
  const form = useForm<FormValues>({
    resolver: zodResolver(inspirationSchema),
    defaultValues: {
      websiteInspiration: weekOneData?.inspirationWebsites || [],
      twitterInspiration: weekOneData?.inspirationAccounts || [],
      uploadedFiles: [],
    },
  });

  const onSubmit = async (data: FormValues) => {
    setIsLoading(true);
    await submitWeekOneData({
      inspirationWebsites: data.websiteInspiration,
      inspirationAccounts: data.twitterInspiration,
    });
    setIsLoading(false);

    handleStepOneCompleted('publicInspiration', true);
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <Form {...form}>
          <form
            id="inspirationForm"
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-6"
          >
            <FormField
              control={form.control}
              name="websiteInspiration"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    What websites do you want to use as inspiration for your
                    content?
                  </FormLabel>
                  <FormControl>
                    <InputCollection
                      field={field}
                      placeholder="Enter public inspiration"
                      buttonText="Add Public Inspiration"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="twitterInspiration"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    What accounts do you want to use as inspiration for your
                    content?
                  </FormLabel>
                  <FormControl>
                    <InputCollection
                      field={field}
                      placeholder="Enter their account (e.g. elonmusk)"
                      buttonText="Add Account Inspiration"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="uploadedFiles"
              render={({ field: { onChange, value, ...field } }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    Upload CSV files with additional inspiration
                  </FormLabel>
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="fileUpload"
                      className="flex h-fit cursor-pointer items-center justify-center gap-2 rounded-md border border-gray-200 p-2 py-4 transition-all duration-300 hover:bg-gray-50/50 hover:shadow-xs"
                    >
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 p-4">
                          <UploadIcon className="h-6 w-6 text-gray-800" />
                        </div>
                        <div className="flex flex-col items-center gap-2">
                          <div className="text-base font-semibold text-gray-900">
                            Upload your files
                          </div>
                          <p className="text-sm text-gray-500">
                            Drag and drop your CSV, PNG, JPG or PDF files, or
                            click to browse
                          </p>
                          <p className="text-xs text-gray-400">
                            Maximum file size: 10MB
                          </p>
                        </div>
                        {value.length > 0 && (
                          <div className="text-sm text-gray-500">
                            {value.length} file(s) selected
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        className="hidden"
                        multiple
                        accept=".png, .jpg, .pdf"
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          onChange(files);
                        }}
                        {...field}
                        id="fileUpload"
                      />
                    </label>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </SectionCard>
      <div className="flex justify-end">
        <Button type="submit" form="inspirationForm" disabled={isLoading}>
          {isLoading ? 'Submitting...' : 'Submit'}
        </Button>
      </div>
    </div>
  );
}
