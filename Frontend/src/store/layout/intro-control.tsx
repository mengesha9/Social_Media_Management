import { create } from 'zustand';

interface IntroControlState {
  display: boolean;
  setDisplay: (display: boolean) => void;
}

export const useIntroControl = create<IntroControlState>((set) => ({
  display: true,
  setDisplay: (display) => set({ display }),
}));
