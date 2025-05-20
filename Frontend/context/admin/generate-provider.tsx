"use client"

interface GenerateContextType {
  generate: boolean
  setGenerate: (generate: boolean) => void
}

import { createContext, ReactNode, useContext, useState } from "react"

export const GenerateContext = createContext<GenerateContextType>({
  generate: false,
  setGenerate: () => {},
})

export const useGenerate = () => {
  return useContext(GenerateContext)
}

export const GenerateProvider = ({ children }: { children: ReactNode }) => {
  const [generate, setGenerate] = useState(false)

  return (
    <GenerateContext.Provider value={{ generate, setGenerate }}>
      {children}
    </GenerateContext.Provider>
  )
}
