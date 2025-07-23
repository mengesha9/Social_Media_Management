import { CheckIcon } from "lucide-react"

interface Step {
  id: number
  title: string
  description: string
  completed: boolean
  current?: boolean
}

interface HorizontalStepperProps {
  steps: Step[]
}

export function HorizontalStepper({ steps }: HorizontalStepperProps) {
  return (
    <div className="rounded-lg p-6">
      <div className="relative">
        <div className="flex justify-between items-start">
          {steps.map((step, index) => (
            <div key={step.id} className="flex flex-col items-center relative z-10 flex-1">
              {/* Connecting line to next step */}
              {index < steps.length - 1 && (
                <div className="absolute top-6 left-1/2 w-full h-0.5 -translate-y-0.5">
                  <div 
                    className={`h-full transition-all duration-700 ease-out ${
                      step.completed ? "bg-gray-400 dark:bg-gray-500" : "bg-gray-200 dark:bg-gray-700"
                    }`}
                    style={{ marginLeft: '24px', marginRight: '24px' }}
                  />
                </div>
              )}
              
              {/* Step indicator */}
              <div
                className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all duration-500 ease-out relative z-10 ${
                  step.completed
                    ? "bg-gray-600 dark:bg-gray-500 border-gray-600 dark:border-gray-500 text-white"
                    : step.current
                    ? "bg-purple-500 border-purple-500 text-white"
                    : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-600 text-gray-400 dark:text-gray-500"
                }`}
              >
                {step.completed ? (
                  <CheckIcon className="h-5 w-5" />
                ) : (
                  <span className="text-sm font-medium">{step.id}</span>
                )}
              </div>
              
              {/* Step content */}
              <div className="mt-4 text-center max-w-[180px]">
                <h3
                  className={`font-semibold text-sm leading-tight transition-colors duration-300 ${
                    step.completed
                      ? "text-gray-700 dark:text-gray-300"
                      : step.current
                      ? "text-gray-900 dark:text-gray-100"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {step.title}
                </h3>
                <p
                  className={`text-xs mt-1 leading-relaxed transition-colors duration-300 ${
                    step.completed
                      ? "text-gray-600 dark:text-gray-300"
                      : step.current
                      ? "text-gray-700 dark:text-gray-300"
                      : "text-gray-400 dark:text-gray-500"
                  }`}
                >
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}