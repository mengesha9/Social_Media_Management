import {
  ArrowUpRightIcon,
  PhoneIcon,
  PresentationChartBarIcon,
} from "@heroicons/react/24/outline"
import React, { useEffect, useState } from "react"
import Header from "./header/header"
import Cal, { getCalApi } from "@calcom/embed-react"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  LANDING_FORM_FIRST_NAME_PLACEHOLDER,
  LANDING_FORM_LAST_NAME_PLACEHOLDER,
  LANDING_FORM_WORK_EMAIL_PLACEHOLDER,
  LANDING_FORM_COMPANY_NAME_PLACEHOLDER,
  LANDING_FORM_JOB_TITLE_PLACEHOLDER,
  LANDING_FORM_NOTE_PLACEHOLDER,
} from "@/constants/landing/landing-form-constants"

import {
  saveLandingContactData,
  type LandingContactDataInput,
} from "@/fetches/landing/saveLandingContactData"
import {
  submitToLeadConnector,
  type LeadConnectorSubmissionInput,
} from "@/fetches/landing/submitToLeadConnector"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { landingFormSchema } from "@/schemas/landing/contact-form-schema"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/utils/ui/utils"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { TriangleAlertIcon } from "lucide-react"

const content: {
  key: string
  icon: React.ElementType
  label: string
  note: string
  value: string
  href?: string
}[] = [
  {
    key: "founders",
    icon: PresentationChartBarIcon,
    label: "Chat with Founders",
    note: "Speak with our founding team",
    value: "founders@heysquib.com",
  },
  {
    key: "demo",
    icon: PhoneIcon,
    label: "Information",
    note: "Let's talk shop",
    value: "info@heysquib.com",
    href: "mailto:info@heysquib.com",
  },
]

const DemoCalendar = () => {
  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      cal("ui", { hideEventTypeDetails: false, layout: "month_view" })
    })()
  }, [])

  return (
    <div className="w-full overflow-hidden rounded-lg">
      <Cal
        namespace="demo"
        calLink="team/squib/demo"
        style={{ width: "100%", height: "500px", overflow: "scroll" }}
        config={{ layout: "month_view" }}
      />
    </div>
  )
}

const PartnershipsCalendar = () => {
  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "partnerships" })
      cal("ui", { hideEventTypeDetails: false, layout: "month_view" })
    })()
  }, [])

  return (
    <div className="w-full overflow-hidden rounded-lg">
      <Cal
        namespace="partnerships"
        calLink="team/squib/partnerships"
        style={{ width: "100%", height: "500px", overflow: "scroll" }}
        config={{ layout: "month_view" }}
      />
    </div>
  )
}

type FormValues = LandingContactDataInput

const ContactForm = () => {
  const [error, setError] = useState<string | null>(null)
  const [didSubmit, setDidSubmit] = useState<boolean | null>(null)
  const form = useForm<FormValues>({
    resolver: zodResolver(landingFormSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      workEmail: "",
      companyName: "",
      jobTitle: "",
      note: "",
    },
  })

  useEffect(() => {
    const didSubmit = localStorage.getItem("did_submit_contact") === "true"
    setDidSubmit(didSubmit)
  }, [])

  const onSubmit = async (values: FormValues) => {
    try {
      // Submit to both APIs in parallel
      const [internalResult, leadConnectorResult] = await Promise.allSettled([
        saveLandingContactData(values),
        submitToLeadConnector(values as LeadConnectorSubmissionInput),
      ])

      // Check internal API result
      if (
        internalResult.status === "rejected" ||
        (internalResult.status === "fulfilled" &&
          (internalResult.value.error || !internalResult.value.data))
      ) {
        console.error(
          "Internal API error:",
          internalResult.status === "fulfilled"
            ? internalResult.value.error
            : internalResult.reason
        )
        setError("Failed to save contact data")
        return
      }

      // Check LeadConnector result (log but don't fail the form if this fails)
      if (
        leadConnectorResult.status === "rejected" ||
        (leadConnectorResult.status === "fulfilled" &&
          leadConnectorResult.value.error)
      )
        localStorage.setItem("did_submit_contact", "true")
      setDidSubmit(true)
    } catch (error) {
      console.error("Error submitting form:", error)
      setError("Failed to save contact data")
    }
  }

  if (didSubmit === null) {
    return <></>
  }

  if (didSubmit) {
    return <DidSubmitView />
  }

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-2xl rounded-md border border-gray-200 bg-white p-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-lg font-medium">Welcome to Squib</h1>
          <p className="text-sm text-gray-500">
            Please provide the following information to proceed:
          </p>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-4 space-y-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={LANDING_FORM_FIRST_NAME_PLACEHOLDER}
                        {...field}
                        disabled={form.formState.isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={LANDING_FORM_LAST_NAME_PLACEHOLDER}
                        {...field}
                        disabled={form.formState.isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="workEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Work Email</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={LANDING_FORM_WORK_EMAIL_PLACEHOLDER}
                      type="email"
                      {...field}
                      disabled={form.formState.isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={LANDING_FORM_COMPANY_NAME_PLACEHOLDER}
                        {...field}
                        disabled={form.formState.isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="jobTitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Title</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={LANDING_FORM_JOB_TITLE_PLACEHOLDER}
                        {...field}
                        disabled={form.formState.isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Message</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={LANDING_FORM_NOTE_PLACEHOLDER}
                      className="resize-none"
                      {...field}
                      disabled={form.formState.isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              disabled={form.formState.isSubmitting || !form.formState.isDirty}
              className="w-full"
            >
              {form.formState.isSubmitting ? "Saving..." : "Continue"}
            </Button>
            {error && (
              <Alert variant="destructive">
                <TriangleAlertIcon className="-mt-1 h-4 w-4" />
                <AlertTitle>Failed to submit</AlertTitle>
                <AlertDescription>Please try again later.</AlertDescription>
              </Alert>
            )}
          </form>
        </Form>
      </div>
    </div>
  )
}

const SectionContact = () => {
  const [activeTab, setActiveTab] = useState<
    "Questions" | "Demo" | "Partnerships"
  >("Questions")
  const [copied, setCopied] = useState({
    founders: false,
    demo: false,
  })

  const copyToClipboard = async (value: string, key: string) => {
    if (!navigator.clipboard) {
      const textArea = document.createElement("textarea")
      textArea.value = value
      document.body.appendChild(textArea)
      textArea.select()
      try {
        document.execCommand("copy")
        setCopied({ ...copied, [key]: true })
      } catch {}
      document.body.removeChild(textArea)
    } else {
      try {
        await navigator.clipboard.writeText(value)
        setCopied({ ...copied, [key]: true })
      } catch {}
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setCopied({ founders: false, demo: false })
    }, 2000)

    return () => clearTimeout(timer)
  }, [copied])

  return (
    <div
      id="contact"
      className="bg-background-secondary relative scroll-mt-20 overflow-hidden py-10 md:py-20"
    >
      <div className="flex flex-col px-4 pt-16 sm:pt-24">
        <Header
          title="Contact Squib"
          subtitle="Have questions? We'd love to hear from you. Send us a message and we'll respond wickedly fast."
          defaultView
          className="mb-12"
        />
      </div>

      <div
        className="pointer-events-none absolute top-0 left-0 h-[60%] w-full opacity-20"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='12' cy='12' r='2' fill='rgba(100, 100, 100, 0.6)'/%3E%3C/svg%3E")`,
          backgroundSize: "24px 24px",
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
        }}
      />

      <div className="absolute inset-0 opacity-20">
        <div className="bg-primary absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[180px]"></div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-screen-lg px-4">
        <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">
          {/* Left side navigation - shows on top for mobile, left side for desktop */}
          <div className="order-1 flex w-full flex-col gap-6 lg:order-none lg:w-1/4">
            <div className="flex flex-col rounded-lg border border-gray-200 bg-white p-1 lg:p-2">
              {["Questions", "Demo", "Partnerships"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab as typeof activeTab)}
                  className={cn(
                    "flex items-center justify-center rounded-md px-4 py-3 text-center font-medium transition-all duration-200 lg:justify-start lg:text-left",
                    activeTab === tab
                      ? "bg-purple-100 text-gray-900"
                      : "text-gray-500 hover:bg-gray-50 hover:text-gray-700"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Contact Cards - Hidden on mobile, shown on sm screens and above */}
            <div className="hidden sm:grid sm:grid-cols-1 sm:gap-4 md:grid-cols-2 lg:grid-cols-1">
              {content.map((item, index) => (
                <div
                  className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-3"
                  key={index}
                >
                  <div className="flex w-fit flex-row items-center justify-center rounded-md border border-gray-200 p-2">
                    {React.createElement(item.icon, { className: "w-5 h-5" })}
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-1">
                      <p className="text-md font-semibold text-gray-950">
                        {item.label}
                      </p>
                      <p className="text-sm text-gray-500">{item.note}</p>
                    </div>
                    <div
                      className="group flex h-5 cursor-pointer flex-row items-center gap-2"
                      onClick={() =>
                        item.href
                          ? window.open(item.href, "_blank")
                          : copyToClipboard(item.value, item.key)
                      }
                    >
                      <div className="flex w-fit flex-row items-center justify-center rounded-md border border-gray-200 p-1 transition-all duration-300 group-hover:bg-gray-50">
                        <ArrowUpRightIcon className="h-2 w-2" />
                      </div>
                      <p className="pb-[1px] text-sm text-gray-500 transition-all duration-300 group-hover:text-gray-950">
                        {item.value}
                      </p>
                      {copied[item.key as keyof typeof copied] && (
                        <span className="ml-1 text-xs text-purple-600">
                          Copied!
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right side content */}
          <div className="order-2 w-full lg:order-none lg:w-3/4">
            {activeTab === "Demo" && <DemoCalendar />}
            {activeTab === "Partnerships" && <PartnershipsCalendar />}
            {activeTab === "Questions" && <ContactForm />}
          </div>

          {/* Mobile Contact Cards - Shown only on true mobile, hidden on sm screens and above */}
          <div className="order-3 mt-8 flex w-full flex-col gap-4 sm:hidden">
            {content.map((item, index) => (
              <div
                className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-3"
                key={index}
              >
                <div className="flex w-fit flex-row items-center justify-center rounded-md border border-gray-200 p-2">
                  {React.createElement(item.icon, { className: "w-5 h-5" })}
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1">
                    <p className="text-md font-semibold text-gray-950">
                      {item.label}
                    </p>
                    <p className="text-sm text-gray-500">{item.note}</p>
                  </div>
                  <div
                    className="group flex h-5 cursor-pointer flex-row items-center gap-2"
                    onClick={() =>
                      item.href
                        ? window.open(item.href, "_blank")
                        : copyToClipboard(item.value, item.key)
                    }
                  >
                    <div className="flex w-fit flex-row items-center justify-center rounded-md border border-gray-200 p-1 transition-all duration-300 group-hover:bg-gray-50">
                      <ArrowUpRightIcon className="h-2 w-2" />
                    </div>
                    <p className="pb-[1px] text-sm text-gray-500 transition-all duration-300 group-hover:text-gray-950">
                      {item.value}
                    </p>
                    {copied[item.key as keyof typeof copied] && (
                      <span className="ml-1 text-xs text-purple-600">
                        Copied!
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SectionContact

const DidSubmitView = () => {
  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-2xl rounded-md border border-gray-200 bg-white p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-purple-100">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="text-primary h-8 w-8"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          <h1 className="text-2xl font-semibold text-gray-900">
            Thank you for your message
          </h1>

          <p className="max-w-md text-gray-500">
            We've received your inquiry and our team will get back to you
            wickedly fast. We appreciate your interest in Squib!
          </p>

          <Button
            className="mt-2"
            onClick={() => {
              localStorage.removeItem("did_submit_contact")
              window.location.reload()
            }}
          >
            Submit another message
          </Button>
        </div>
      </div>
    </div>
  )
}
