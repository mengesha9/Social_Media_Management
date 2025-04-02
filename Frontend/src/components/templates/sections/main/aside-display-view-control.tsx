"use client"

export const AsideDisplayViewControl = ({
  children,
}: {
  children: React.ReactNode
}) => {
  // Remove unused state variables
  // const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="relative top-12 pr-4">
      <div className="flex-shrink-0 w-[300px] sticky top-4 flex flex-col gap-4">
        {children}
      </div>
      {/* <div className="flex-grow"></div> */}
    </div>
  )
}
