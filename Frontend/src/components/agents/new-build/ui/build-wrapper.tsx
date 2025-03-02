import GridLayout from "@/components/layout/grid/grid-layout"

type BuildWrapperProps = {
  children: React.ReactNode
}

export default function BuildWrapper({ children }: BuildWrapperProps) {
  return (
    <GridLayout fullScreen columns={4} gap="md" className="mt-6">
      {children}
    </GridLayout>
  )
}
