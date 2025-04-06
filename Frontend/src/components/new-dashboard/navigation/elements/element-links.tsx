"use client"

import { Separator } from "@/components/new-dashboard/ui/separator"
import { NavigationLink } from "@/new-src/constants/navigation/types"
import { ExternalLinkIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import IconRender from "../../icon/icon-render"

export default function ElementLinks({ links }: { links: NavigationLink[] }) {
  const pathname = usePathname()
  const pathNameNoQuery = pathname.split("?")[0]

  return (
    <div className="flex flex-col gap-2">
      {links.map((link) => (
        <ElementLink
          key={link.label}
          link={link}
          active={link.href === pathNameNoQuery}
        />
      ))}
    </div>
  )
}

export function ElementLink({
  link,
  active,
}: {
  link: NavigationLink
  active: boolean
}) {
  return (
    <>
      <Link
        href={link.href || "/"}
        className={`flex flex-row justify-between items-center p-2 rounded-md hover:bg-gray-50 text-gray-700 hover:text-gray-900 ${
          active ? "bg-gray-100 text-gray-950" : ""
        }`}
      >
        <div className="flex flex-row items-center gap-2 h-fit">
          <div className="h-fit w-fit">
            <IconRender iconName={link.iconName} />
          </div>
          <span className="text-base">{link.label}</span>
        </div>
        {link.external && <ExternalLinkIcon className="w-4 h-4" />}
      </Link>
      {link.separator && <Separator className="my-2" />}
    </>
  )
}
