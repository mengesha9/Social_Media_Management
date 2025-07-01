import React from "react"
import SquibIcon from "@/components/interface/squib-icon"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <main className="min-h-screen px-8 py-4">
      <nav className="mx-auto flex max-w-screen-xl items-center justify-between">
        <div className="py-2">
          <SquibIcon className="w-26" />
        </div>
        <Skeleton className="h-9 w-28.25" />
      </nav>
      <section className="mt-24 text-center">
        <h1 className="mb-2 text-2xl font-medium">
          We are currently building your Persona
        </h1>
        <p className="text-muted-foreground mb-8 text-sm">
          This can take a while, feel free to leave this page and come back
          later.
        </p>
        <div className="mx-auto flex w-full max-w-screen-md flex-col items-center gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <LoadingItemLine key={`${i}-loading-item-line`} />
          ))}
        </div>
      </section>
    </main>
  )
}

const LoadingItemLine = () => {
  return (
    <div className="flex w-full items-center justify-start gap-2 rounded-lg border p-1 opacity-50">
      <div className="bg-muted rounded-md border p-2">
        <div className="size-5 rounded-full border" />
      </div>
      <Skeleton
        className="h-5"
        style={{ width: `${Math.floor(Math.random() * 51) + 100}px` }}
      />
      <Skeleton className="mr-2 ml-auto h-5 w-11.25" />
    </div>
  )
}
