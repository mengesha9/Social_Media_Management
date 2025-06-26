"use client"
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { UserInfo } from "@/types/user"
import React from "react"

export default function AdminPanel({ user }: { user: UserInfo }) {
  return (
    <div className="flex flex-col gap-2">
      <DialogHeader className="flex flex-col gap-1">
        <DialogTitle className="font-display text-2xl">Admin Panel</DialogTitle>
        <DialogDescription>
          You are logged in at {user.fullName}, ({user.email})
        </DialogDescription>
      </DialogHeader>
    </div>
  )
}
