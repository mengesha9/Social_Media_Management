import GridSection from "@/components/layout/grid/grid-section"

type MenuWrapperProps = {
  children: React.ReactNode
}

export default function MenuWrapper({ children }: MenuWrapperProps) {
  return (
    <GridSection
      columns={1}
      className="bg-gray-50 p-3 rounded-md flex flex-col gap-2"
      paddingTop="none"
      gap="xs"
    >
      {children}
    </GridSection>
  )
}
