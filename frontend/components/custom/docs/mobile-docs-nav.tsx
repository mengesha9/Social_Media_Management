"use client"

import Link from "next/link"
import { Menu } from "lucide-react"
import { cn } from "@/utils/ui/utils"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Doc } from "@/lib/docs"

interface MobileDocsNavProps {
  docs: Doc[]
  currentSlug?: string
}

export function MobileDocsNav({ docs, currentSlug }: MobileDocsNavProps) {
  return (
    <div className="md:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon">
            <Menu className="h-4 w-4" />
            <span className="sr-only">Toggle navigation menu</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Documentation</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {docs.map((doc) => (
            <DropdownMenuItem key={doc.slug} asChild>
              <Link
                href={`/docs/${doc.slug}`}
                className={cn(
                  "w-full cursor-pointer",
                  currentSlug === doc.slug
                    ? "bg-muted text-foreground font-medium"
                    : "text-muted-foreground"
                )}
              >
                {doc.title}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
