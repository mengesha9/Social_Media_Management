import { create } from "zustand"

interface ProgressStore {
  isSubmitting: boolean
  stages: {
    stage1: {
      social: boolean
      cloning: boolean
    }
    stage2: {
      profile: boolean
      voice: boolean
      advanced: boolean
    }
    stage3: {
      evaluation: boolean
    }
  }
  updateStage: (
    stage: keyof ProgressStore["stages"],
    step:
      | "social"
      | "cloning"
      | "profile"
      | "voice"
      | "advanced"
      | "evaluation",
    value: boolean
  ) => void
  getStageProgress: (stage: keyof ProgressStore["stages"]) => {
    completed: number
    totalSteps: number
  }
  getStageComplete: (stage: keyof ProgressStore["stages"]) => boolean
  setIsSubmitting: (value: boolean) => void
  getStageStatus: (stage: keyof ProgressStore["stages"]) => {
    [key: string]: boolean
  }
  resetProgress: () => void
}

export const useProgress = create<ProgressStore>((set, get) => ({
  isSubmitting: false,
  stages: {
    stage1: {
      social: false,
      cloning: false,
    },
    stage2: {
      profile: false,
      voice: false,
      advanced: true,
    },
    stage3: {
      evaluation: false,
    },
  },
  updateStage: (
    stage: keyof ProgressStore["stages"],
    step:
      | "social"
      | "cloning"
      | "profile"
      | "voice"
      | "advanced"
      | "evaluation",
    value: boolean
  ) =>
    set((state) => ({
      stages: {
        ...state.stages,
        [stage]: {
          ...state.stages[stage],
          [step]: value,
        },
      },
    })),
  getStageProgress: (stage: keyof ProgressStore["stages"]) => {
    const steps = Object.values(get().stages[stage])
    const totalSteps = steps.length
    const completed = steps.filter((step) => step).length
    return { completed, totalSteps }
  },
  getStageComplete: (stage: keyof ProgressStore["stages"]) => {
    const steps = Object.values(get().stages[stage])
    return steps.every((step) => step)
  },
  setIsSubmitting: (value: boolean) => set({ isSubmitting: value }),
  getStageStatus: (stage: keyof ProgressStore["stages"]) => {
    return get().stages[stage]
  },
  resetProgress: () =>
    set({
      stages: {
        stage1: { social: false, cloning: false },
        stage2: { profile: false, voice: false, advanced: true },
        stage3: { evaluation: false },
      },
    }),
}))
