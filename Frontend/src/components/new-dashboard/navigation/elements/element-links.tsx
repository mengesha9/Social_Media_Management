import { NavigationLink } from "@/new-src/constants/navigation/types"
import { ExternalLinkIcon } from "lucide-react"
import Link from "next/link"
import IconRender from "../../icon/icon-render"

export default function ElementLinks({ links }: { links: NavigationLink[] }) {
  return (
    <div className="flex flex-col gap-2">
      {links.map((link) => (
        <ElementLink key={link.label} link={link} />
      ))}
    </div>
  )
}

export function ElementLink({ link }: { link: NavigationLink }) {
  return (
    <Link
      href={link.href}
      className="flex flex-row justify-between items-center p-2 rounded-md hover:bg-gray-50 text-gray-700 hover:text-gray-900"
    >
      <div className="flex flex-row items-center gap-2 h-fit">
        <div className="h-fit w-fit">
          <IconRender iconName={link.iconName} />
        </div>
        <span className="text-base">{link.label}</span>
      </div>
      {link.external && <ExternalLinkIcon className="w-4 h-4" />}
    </Link>
  )
}
