"use client"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import InputCollection from "@/features/build/interface/steps/inputs/input-collection"
import {
  audienceFunnel,
  brandPurpose,
  competitorAnalysis,
  contentDirection,
  productDetails,
} from "@/features/onboarding/content-steps/business-goals-form"
import { inspirationSchema } from "@/features/onboarding/content-steps/public-inspiration-form"
import { useFiles } from "@/lib/hooks/useFiles"
import { fetchProcessInformation } from "@/mutations/admin/collections/fetchProcessInformation"
import { updateBusinessGoals } from "@/mutations/admin/collections/updateBusinessGoals"
import { updateProcessBusinessInterest } from "@/mutations/admin/collections/updateProcessBusinessInterest"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { processTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import {
  Bot,
  BriefcaseIcon,
  CalendarArrowUp,
  CalendarArrowUpIcon,
  CalendarHeart,
  CreditCard,
  FileIcon,
  Globe,
  Hash,
  ImageIcon,
  ListTodo,
  Loader2,
  MailCheck,
  UploadIcon,
  VideoIcon,
  X,
} from "lucide-react"
import Image from "next/image"
import { forwardRef, useImperativeHandle, useRef, useState } from "react"
import { useForm, UseFormReturn } from "react-hook-form"
import { z } from "zod"
import { FormDisplayDropdown } from "../ui/form-display-dropdown"

// Add type definition after imports
type ProcessDisplayData = Awaited<
  ReturnType<typeof fetchProcessInformation>
>["data"]

// Add interface for FormSix ref
interface FormSixRef {
  getFileState: () => {
    existingFiles: string[]
    newFiles: File[]
    filesToDelete: string[]
  }
  uploadNewFiles: (files: File[]) => Promise<string[]>
  deleteOldFiles: (fileUrls: string[]) => Promise<void>
}

export function ProcessDisplay({
  displayData,
}: {
  displayData: ProcessDisplayData
}) {
  const [isLoading, setIsLoading] = useState(false)
  const formSixRef = useRef<FormSixRef>(null)

  const formOne = useForm<z.infer<typeof brandPurpose>>({
    // @ts-expect-error - Type instantiation is excessively deep
    resolver: zodResolver(brandPurpose),
    defaultValues: {
      brandType: displayData?.businessGoals?.brandType || "",
      businessName: displayData?.businessGoals?.name || "",
      businessWebsite: displayData?.businessGoals?.website || "",
      brandVoice: displayData?.businessGoals?.brandVoice || "",
    },
  })

  const formTwo = useForm<z.infer<typeof contentDirection>>({
    // @ts-expect-error - Type instantiation is excessively deep
    resolver: zodResolver(contentDirection),
    defaultValues: {
      vertical: displayData?.businessGoals?.vertical || "",
      postLength: displayData?.businessGoals?.postLength || "",
      perspective: displayData?.businessGoals?.perspective || "",
    },
  })

  const formThree = useForm<z.infer<typeof audienceFunnel>>({
    // @ts-expect-error - Type instantiation is excessively deep
    resolver: zodResolver(audienceFunnel),
    defaultValues: {
      targetAudience: displayData?.businessGoals?.targetAudience || "",
      conversionFunnel: displayData?.businessGoals?.conversionFunnel || "",
      productDescription: displayData?.businessGoals?.productDescription || "",
      audienceInformation:
        displayData?.businessGoals?.audienceInformation || "",
      pitchDirections: displayData?.businessGoals?.pitchDirections || "",
    },
  })

  const formFour = useForm<z.infer<typeof productDetails>>({
    // @ts-expect-error - Type instantiation is excessively deep
    resolver: zodResolver(productDetails),
    defaultValues: {
      productExplanation: displayData?.businessGoals?.productExplanation || "",
      agentFocus: displayData?.businessGoals?.agentFocus || "",
    },
  })

  const formFive = useForm<z.infer<typeof competitorAnalysis>>({
    // @ts-expect-error - Type instantiation is excessively deep
    resolver: zodResolver(competitorAnalysis),
    defaultValues: {
      competitor: displayData?.businessGoals?.competitor || "",
      contactList: displayData?.businessGoals?.contactList || "",
    },
  })

  const formSix = useForm<z.infer<typeof inspirationSchema>>({
    // @ts-expect-error - Type instantiation is excessively deep
    resolver: zodResolver(inspirationSchema),
    defaultValues: {
      inspirationWebsites:
        displayData?.businessGoals?.inspirationWebsites || [],
      inspirationAccounts:
        displayData?.businessGoals?.inspirationAccounts || [],
      inspirationFiles: displayData?.businessGoals?.inspirationFiles || [],
    },
  })

  const handleSaveChanges = async () => {
    if (!displayData?.process?.id) {
      toast({
        title: "No process found",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)

    try {
      // Handle file uploads and deletes from FormSix
      if (formSixRef.current) {
        const { newFiles, filesToDelete } = formSixRef.current.getFileState()

        // Delete files marked for deletion
        if (filesToDelete.length > 0) {
          await formSixRef.current.deleteOldFiles(filesToDelete)
        }

        // Upload new files
        let newFileUrls: string[] = []
        if (newFiles.length > 0) {
          newFileUrls = await formSixRef.current.uploadNewFiles(newFiles)
        }

        // Update form with final file URLs
        const currentFiles = formSix.getValues("inspirationFiles") || []
        const remainingFiles = currentFiles.filter(
          (url) => !filesToDelete.includes(url)
        )
        const finalFileUrls = [...remainingFiles, ...newFileUrls]
        formSix.setValue("inspirationFiles", finalFileUrls)
      }

      // Get all form values
      const formOneValues = formOne.getValues()
      const formTwoValues = formTwo.getValues()
      const formThreeValues = formThree.getValues()
      const formFourValues = formFour.getValues()
      const formFiveValues = formFive.getValues()
      const formSixValues = formSix.getValues()

      // Map form values to match the expected schema
      const businessGoalsData = {
        // Map businessName to name (required field)
        name:
          formOneValues.businessName || displayData?.businessGoals?.name || "",
        // Map businessWebsite to website
        website: formOneValues.businessWebsite || "",
        // Include all other fields
        brandType: formOneValues.brandType,
        brandVoice: formOneValues.brandVoice,
        ...formTwoValues,
        ...formThreeValues,
        ...formFourValues,
        ...formFiveValues,
        ...formSixValues,
      }

      const result = await updateBusinessGoals(
        displayData?.process?.id || "",
        businessGoalsData
      )

      if (!result.success) {
        toast({
          title: "Failed to save changes",
          description: result.error || "Please try again later",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Changes saved",
        description: "Changes saved successfully",
        variant: "success",
      })
    } catch (error) {
      console.error("Error saving changes:", error)
      toast({
        title: "Failed to save changes",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (!displayData) {
    return <div>Process not found</div>
  }

  return (
    <div className="grid grid-cols-12 gap-4">
      <div className="col-span-8 flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-md border border-gray-200 p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-md border border-gray-200 bg-gray-200">
            <p className="text-base font-medium">
              {displayData.user?.fullName
                ?.split(" ")
                .map((name: string) => name[0])
                .join("")}
            </p>
          </div>
          <div className="flex flex-col">
            <p className="text-base font-medium">
              {displayData.user?.fullName}
            </p>
            <p className="text-sm text-gray-500">{displayData.user?.email}</p>
          </div>
        </div>

        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-medium">Process Form</h3>
            <p className="text-sm text-gray-500">
              The following form is the form that the user filled out to create
              this process.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveChanges}
            disabled={isLoading}
          >
            {isLoading ? "Saving..." : "Save Changes"}
          </Button>
        </div>

        <Separator />

        <div className="mb-8 flex flex-col gap-4">
          <FormOne formOne={formOne} />
          <FormTwo formTwo={formTwo} />
          <FormThree formThree={formThree} />
          <FormFour formFour={formFour} />
          <FormFive formFive={formFive} />
          <FormSix formSix={formSix} ref={formSixRef} />
        </div>
      </div>
      <div className="col-span-4 flex flex-col gap-4">
        {displayData.user && <UserInformationDisplay user={displayData.user} />}
        {displayData.process && (
          <ProcessInformationDisplay process={displayData.process} />
        )}
      </div>
    </div>
  )
}

function UserInformationDisplay({
  user,
}: {
  user: InferSelectModel<typeof usersTable>
}) {
  return (
    <div className="flex flex-col rounded-md border border-gray-200">
      <div className="flex items-center justify-between p-4">
        <h3 className="text-base font-medium">User Information</h3>
      </div>
      <Separator />
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarArrowUp className="h-4 w-4" />
            <p className="text-base font-medium">Created At</p>
          </div>
          <p className="text-base text-gray-700">
            {user.createdAt
              ? new Date(user.createdAt).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })
              : ""}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MailCheck className="h-4 w-4" />
            <p className="text-base font-medium">Email Verified</p>
          </div>
          <p className="text-base text-gray-700">
            {user.emailVerified ? "Yes" : "No"}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            <p className="text-base font-medium">Plan</p>
          </div>
          <p className="text-base text-gray-700">
            {user.plan
              ? user.plan.charAt(0).toUpperCase() + user.plan.slice(1)
              : "Not set"}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            <p className="text-base font-medium">Timezone</p>
          </div>
          <p className="text-base text-gray-700">
            {user.timezone || "Not set"}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            <p className="text-base font-medium">Agent Limit</p>
          </div>
          <p className="text-base text-gray-700">
            {user.agentLimit || "Not set"}
          </p>
        </div>
      </div>
    </div>
  )
}

function ProcessInformationDisplay({
  process,
}: {
  process: InferSelectModel<typeof processTable>
}) {
  const [isLoading, setIsLoading] = useState(false)
  const [displayBusinessInterest, setDisplayBusinessInterest] = useState(
    process.displayBusinessInterest
  )

  const handleChangeBusinessInterest = async (checked: boolean) => {
    const originalValue = displayBusinessInterest

    // Optimistically update the UI
    setDisplayBusinessInterest(checked)
    setIsLoading(true)

    const { success, error, status } = await updateProcessBusinessInterest(
      process.id || "",
      checked
    )

    if (error) {
      // Revert to original state on failure
      setDisplayBusinessInterest(originalValue)
      toast({
        title: "Failed to update business interest",
        description: "Please try again later",
        variant: "destructive",
      })
    }

    if (success) {
      // Confirm the state with the server response
      setDisplayBusinessInterest(status || false)

      toast({
        title: "Business interest updated",
        description: "Business interest updated successfully",
        variant: "success",
      })
    }

    setIsLoading(false)
  }

  return (
    <div className="flex flex-col rounded-md border border-gray-200">
      <div className="flex items-center justify-between p-4">
        <h3 className="text-base font-medium">Process Information</h3>
      </div>
      <Separator />
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4" />
            <p className="text-base font-medium">Process ID</p>
          </div>
          <p className="text-base text-gray-700">
            {process.id?.slice(0, 8)}...
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListTodo className="h-4 w-4" />
            <p className="text-base font-medium">Step</p>
          </div>
          <p className="text-base text-gray-700">{process.step}</p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarHeart className="h-4 w-4" />
            <p className="text-base font-medium">Created At</p>
          </div>
          <p className="text-base text-gray-700">
            {process.createdAt
              ? new Date(process.createdAt).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })
              : ""}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarArrowUpIcon className="h-4 w-4" />
            <p className="text-base font-medium">Updated At</p>
          </div>
          <p className="text-base text-gray-700">
            {process.updatedAt
              ? new Date(process.updatedAt).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })
              : ""}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BriefcaseIcon className="h-4 w-4" />
            <p className="text-base font-medium">Display Business Interest</p>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={displayBusinessInterest}
              onCheckedChange={handleChangeBusinessInterest}
              disabled={isLoading}
            />
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          </div>
        </div>
      </div>
    </div>
  )
}

function FormOne({
  formOne,
}: {
  formOne: UseFormReturn<z.infer<typeof brandPurpose>>
}) {
  return (
    <FormDisplayDropdown
      title="Tell us about your brand"
      description="Let's start by understanding your brand identity and online presence"
    >
      <Form {...formOne}>
        <form className="space-y-6" id="formOne">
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
                  <Input {...field} placeholder="Enter their brand type" />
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
                  What&apos;s the name of the business we&apos;re creating this
                  for?
                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Enter their business name" />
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
                    placeholder="Enter their business website"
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
                  Would you say your brand voice is more casual and Gen Z, more
                  professional and traditional, or somewhere in between?
                </FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    className="h-24 border border-gray-200 shadow-xs"
                    placeholder="Enter their brand voice"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormDisplayDropdown>
  )
}

function FormTwo({
  formTwo,
}: {
  formTwo: UseFormReturn<z.infer<typeof contentDirection>>
}) {
  return (
    <FormDisplayDropdown
      title="Content Strategy & Voice"
      description="Help us understand how you want to communicate with your audience and shape your social media presence."
    >
      <Form {...formTwo}>
        <form className="space-y-6" id="formOne">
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
                    placeholder="Enter their vertical"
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
                    placeholder="Enter their post length"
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
                    placeholder="Enter their perspective"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormDisplayDropdown>
  )
}

function FormThree({
  formThree,
}: {
  formThree: UseFormReturn<z.infer<typeof audienceFunnel>>
}) {
  return (
    <FormDisplayDropdown
      title="Target Audience & Conversion Goals"
      description="Help us understand who you want to reach and how you want to convert them into customers"
    >
      <Form {...formThree}>
        <form className="space-y-6" id="formOne">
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
                    placeholder="Enter their target audience"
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
                    placeholder="Enter their conversion funnel"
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
                    placeholder="Enter their product description"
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
                    placeholder="Enter their audience information"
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
                    placeholder="Enter their pitch directions"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormDisplayDropdown>
  )
}

function FormFour({
  formFour,
}: {
  formFour: UseFormReturn<z.infer<typeof productDetails>>
}) {
  return (
    <FormDisplayDropdown
      title="Online Product Strategy"
      description="Tell us about your online product and how you want to balance promoting it with your other services"
    >
      <Form {...formFour}>
        <form className="space-y-6" id="formOne">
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
                    placeholder="Enter their product explanation"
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
                  Would you like the agent to focus more on promoting in-person
                  services or this new online product? What&apos;s the rough
                  ratio? Or do you want it to be strictly casual?
                </FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    className="h-24 border border-gray-200 shadow-xs"
                    placeholder="Enter their agent focus"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormDisplayDropdown>
  )
}

function FormFive({
  formFive,
}: {
  formFive: UseFormReturn<z.infer<typeof competitorAnalysis>>
}) {
  return (
    <FormDisplayDropdown
      title="Market Research & Industry Network"
      description="Help us understand your competitors and professional network to create more informed content"
    >
      <Form {...formFive}>
        <form className="space-y-6" id="formOne">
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
                    placeholder="Enter their competitor"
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
                  Do you have a list of contacts or doctors in the industry that
                  we could learn from or incorporate into outreach or content?
                </FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    className="h-24 border border-gray-200 shadow-xs"
                    placeholder="Enter their contact list"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormDisplayDropdown>
  )
}

const FormSix = forwardRef<
  FormSixRef,
  {
    formSix: UseFormReturn<z.infer<typeof inspirationSchema>>
  }
>(({ formSix }, ref) => {
  const {
    existingFiles,
    newFiles,
    handleDeleteExistingFile,
    handleNewFileUpload,
    handleDeleteNewFile,
    uploadNewFiles,
    deleteOldFiles,
    getFileName,
    getFileIconType,
    isImageFile,
    getFileState,
    getDisplayUrl,
  } = useFiles({
    initialFiles: formSix.getValues("inspirationFiles") || [],
  })

  const getFileIcon = (fileName: string) => {
    const iconType = getFileIconType(fileName)
    switch (iconType) {
      case "image":
        return <ImageIcon className="h-4 w-4" />
      case "video":
        return <VideoIcon className="h-4 w-4" />
      default:
        return <FileIcon className="h-4 w-4" />
    }
  }

  // Expose methods to parent component
  useImperativeHandle(ref, () => ({
    getFileState,
    uploadNewFiles,
    deleteOldFiles,
  }))

  return (
    <FormDisplayDropdown
      title="Public Inspiration"
      description="Help us understand your public inspiration"
    >
      <Form {...formSix}>
        <form id="inspirationForm" className="space-y-6">
          <FormField
            control={formSix.control}
            name="inspirationWebsites"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel>
                  What websites do you want to use as inspiration for your
                  content?
                </FormLabel>
                <FormControl>
                  <InputCollection
                    field={field}
                    placeholder="Enter their public inspiration"
                    buttonText="Add Public Inspiration"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={formSix.control}
            name="inspirationAccounts"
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
          <div className="space-y-2">
            <FormLabel>Upload files with additional inspiration</FormLabel>

            {/* Existing Files */}
            {existingFiles.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">
                  Current files:
                </p>
                <div className="grid gap-2">
                  {existingFiles.map((fileUrl: string, index: number) => {
                    const fileName = getFileName(fileUrl)
                    const isImage = isImageFile(fileName)
                    const displayUrl = getDisplayUrl(fileUrl, index)

                    return (
                      <div
                        key={index}
                        className="rounded-md border border-gray-200 p-3"
                      >
                        {isImage ? (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {getFileIcon(fileName)}
                                <span className="truncate text-sm text-gray-700">
                                  {fileName}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteExistingFile(fileUrl)
                                }
                                className="text-red-500 hover:text-red-700"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="flex justify-center">
                              {displayUrl ? (
                                <div className="group relative flex h-48 w-full items-center justify-center overflow-hidden rounded-md bg-gray-100">
                                  <Image
                                    src={displayUrl}
                                    alt={fileName}
                                    className="h-full w-full rounded-md object-cover transition-transform duration-300 group-hover:scale-95"
                                    width={800}
                                    height={800}
                                  />
                                  <div className="absolute inset-0 flex items-center justify-center rounded-md bg-black opacity-0 transition-opacity duration-300 group-hover:opacity-5" />
                                </div>
                              ) : (
                                <div className="flex h-48 w-full animate-pulse items-center justify-center rounded-md bg-gray-100">
                                  <p className="text-sm text-gray-400">
                                    Loading image...
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {getFileIcon(fileName)}
                              <span className="truncate text-sm text-gray-700">
                                {fileName}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteExistingFile(fileUrl)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* New Files */}
            {newFiles.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">
                  Files to upload:
                </p>
                <div className="grid gap-2">
                  {newFiles.map((file: File, index: number) => {
                    const isImage = isImageFile(file.name)
                    const fileUrl = isImage ? URL.createObjectURL(file) : null

                    return (
                      <div
                        key={index}
                        className="rounded-md border border-green-200 bg-green-50 p-3"
                      >
                        {isImage && fileUrl ? (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {getFileIcon(file.name)}
                                <span className="truncate text-sm text-gray-700">
                                  {file.name}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteNewFile(index)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="flex justify-center">
                              <div className="group relative flex h-48 w-full items-center justify-center overflow-hidden rounded-md bg-gray-100">
                                <Image
                                  src={fileUrl}
                                  alt={file.name}
                                  className="h-full w-full rounded-md object-cover transition-transform duration-300 group-hover:scale-95"
                                  width={1000}
                                  height={1000}
                                />
                                <div className="absolute inset-0 flex items-center justify-center rounded-md bg-black opacity-0 transition-opacity duration-300 group-hover:opacity-5" />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {getFileIcon(file.name)}
                              <span className="truncate text-sm text-gray-700">
                                {file.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteNewFile(index)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Upload Area */}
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
                      Upload more files
                    </div>
                    <p className="text-sm text-gray-500">
                      Drag and drop your CSV, PNG, JPG or PDF files, or click to
                      browse
                    </p>
                    <p className="text-xs text-gray-400">
                      Maximum file size: 2MB
                    </p>
                  </div>
                  {existingFiles.length + newFiles.length > 0 && (
                    <div className="text-sm text-gray-500">
                      {existingFiles.length + newFiles.length} file(s) total
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  className="hidden"
                  multiple
                  accept=".png,.jpg,.jpeg,.pdf,.csv,.mp4,.mov,.quicktime,.x-msvideo,.webm"
                  onChange={(e) => handleNewFileUpload(e.target.files)}
                  id="fileUpload"
                />
              </label>
            </div>
          </div>
        </form>
      </Form>
    </FormDisplayDropdown>
  )
})

FormSix.displayName = "FormSix"
