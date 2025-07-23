import { CheckIcon, ArrowRightIcon } from "lucide-react"
import Link from "next/link"

interface Step {
  id: number
  title: string
  description: string
  completed: boolean
  current?: boolean
  route?: string
}

interface HorizontalStepperProps {
  steps: Step[]
}

export function HorizontalStepper({ steps }: HorizontalStepperProps) {
  const currentStep = steps.find(step => step.current) || steps[0]
  
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
      <div className="flex">
        {/* Left side - Compact vertical stepper */}
        <div className="flex flex-col py-8 px-6 bg-gray-50 dark:bg-gray-800/50 border-r border-gray-200 dark:border-gray-700">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center relative py-2">
              {/* Connecting line to next step */}
              {index < steps.length - 1 && (
                <div className="absolute left-[11px] top-6 w-0.5 h-6 bg-gray-300 dark:bg-gray-600" />
              )}
              
              {/* Step indicator */}
              <div
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300 relative z-10 ${
                  step.completed
                    ? "bg-green-500 border-green-500 text-white"
                    : step.current
                    ? "bg-purple-500 border-purple-500 text-white"
                    : "bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-400 dark:text-gray-500"
                }`}
              >
                {step.completed ? (
                  <CheckIcon className="h-3 w-3" />
                ) : (
                  <span className="text-xs font-medium">{step.id}</span>
                )}
              </div>
              
              {/* Step title */}
              <span
                className={`ml-3 text-sm font-medium transition-colors duration-300 ${
                  step.completed
                    ? "text-gray-700 dark:text-gray-300"
                    : step.current
                    ? "text-gray-900 dark:text-gray-100"
                    : "text-gray-500 dark:text-gray-400"
                }`}
              >
                {step.title}
              </span>
            </div>
          ))}
        </div>
        
        {/* Right side - Current step content */}
        <div className="flex-1 p-8">
          <div className="flex items-center justify-between min-h-[120px]">
            <div className="flex-1">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-3">
                {currentStep.title}
              </h3>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                {currentStep.description}
              </p>
            </div>
            
            {/* Action Button */}
            {currentStep.route && (
              <div className="ml-8">
                <Link href={currentStep.route}>
                  <button className="inline-flex items-center gap-2 px-6 py-3 bg-purple-500 text-white font-medium rounded-md hover:bg-purple-600 transition-colors duration-200">
                    {currentStep.completed ? "Review" : "Continue"}
                    <ArrowRightIcon className="h-4 w-4" />
                  </button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}