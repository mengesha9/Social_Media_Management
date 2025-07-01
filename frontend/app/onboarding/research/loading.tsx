import SquibIcon from "@/components/interface/squib-icon"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import {
  BookIcon,
  CheckCircleIcon,
  Loader2Icon,
  TargetIcon,
  UserIcon,
  Volume2Icon,
} from "lucide-react"

export default function loading() {
  return (
    <div className="bg-accent-background flex min-h-screen gap-4 py-6 pr-4 sm:pt-8 md:pt-8 lg:gap-8 lg:px-8 lg:py-8">
      <div className="group sticky top-6 hidden max-h-[calc(100vh-4rem)] w-48 flex-shrink-0 flex-col lg:top-8 lg:flex lg:w-72 xl:w-82">
        <div className="flex h-full flex-col justify-between gap-2">
          <div className="flex flex-col gap-2">
            <div className="py-2">
              <SquibIcon className="w-26" />
            </div>

            <div
              className={`pointer-events-none flex flex-col gap-2 opacity-50 transition-opacity duration-100`}
            >
              <LoadingFormMenuItem
                label="Basic Information"
                description="Provide some basic information about yourself and your brand."
                icon={<UserIcon className="size-5 lg:size-6" />}
              />
              <LoadingFormMenuItem
                label="Goals"
                description="Tell us what you want to achieve with your Persona."
                icon={<TargetIcon className="size-5 lg:size-6" />}
              />
              <LoadingFormMenuItem
                label="Voice & Personality"
                description="Specify the voice and personality of your Persona."
                icon={<Volume2Icon className="size-5 lg:size-6" />}
              />
              <LoadingFormMenuItem
                label="References"
                description="Provide some references and context for your Persona."
                icon={<BookIcon className="size-5 lg:size-6" />}
              />
              <LoadingFormMenuItem
                label="Review"
                description="Review the information entered for your Persona."
                icon={<CheckCircleIcon className="size-5 lg:size-6" />}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-2">
                <h3 className="text-muted-foreground text-sm font-medium">
                  Completion
                </h3>
                <Progress value={0} />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-9 flex-grow" />
                <Skeleton className="h-9 w-9" />
              </div>
            </div>
          </div>
        </div>
        <div className="bg-background flex flex-grow items-center justify-center rounded-lg border px-4 py-3 lg:px-6 lg:py-5">
          <Loader2Icon className="text-muted-foreground/50 size-14 animate-spin" />
        </div>
      </div>
    </div>
  )
}

const LoadingFormMenuItem = ({
  label,
  description,
  icon,
}: {
  label: string
  description: string
  icon: React.ReactNode
}) => {
  return (
    <div
      className={`flex items-start gap-1.5 rounded-md border p-2 transition-colors duration-100 max-lg:px-3 lg:gap-2`}
    >
      <div
        className={`bg-muted text-foreground/85 rounded-md border p-2 transition-colors duration-100 max-lg:hidden`}
      >
        {icon}
      </div>

      <div className="flex flex-col">
        <h4
          className={`text-foreground/85 font-medium transition-colors duration-100`}
        >
          {label}
        </h4>
        <p
          className={`text-muted-foreground/85 text-sm transition-colors duration-100`}
        >
          {description}
        </p>
      </div>
    </div>
  )
}
