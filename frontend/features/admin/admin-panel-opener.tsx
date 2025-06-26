"use client"
import React, { useState } from "react"
import AdminPanel from "./admin-panel"
import { Button } from "@/components/ui/button"
import { ChevronRightIcon, WrenchIcon } from "lucide-react"
import { UserInfo } from "@/types/user"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"

export default function AdminPanelOpener({
  user,
  children,
}: {
  user: UserInfo
  children: React.ReactNode
}) {
  const [isHidden, setIsHidden] = useState(false)

  return (
    <Dialog>
      <div
        className={`${isHidden ? "right-0 bottom-0" : "bg-muted right-2 bottom-2 gap-2 border p-2"} fixed z-50 flex items-center rounded-md opacity-25 hover:opacity-100`}
      >
        <DialogTrigger asChild>
          <Button variant="outline" className={isHidden ? "hidden" : ""}>
            Admin Panel <WrenchIcon />
          </Button>
        </DialogTrigger>
        <Button
          variant="outline"
          size="icon"
          className={isHidden ? "rounded-tr-none rounded-b-none" : ""}
          onClick={() => setIsHidden(!isHidden)}
        >
          <ChevronRightIcon className={isHidden ? "rotate-180" : ""} />
        </Button>
      </div>
      <DialogContent className="max-w-screen-lg!">{children}</DialogContent>
    </Dialog>
  )
}
