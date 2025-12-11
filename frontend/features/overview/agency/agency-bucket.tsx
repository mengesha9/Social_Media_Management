"use client"

import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import { UserInfo } from "@/types/user"
import Link from "next/link"
import AgencyBucketPopover from "./agency-bucket-popover"

export default function AgencyBucket({
  bucket,
  user,
}: {
  bucket: UserBuckets[number]
  user: UserInfo<{ withCredentials: true }>
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <div className="bg-background-elevated hover:bg-card flex w-full cursor-pointer flex-col rounded-lg border p-3 transition-colors duration-75 md:p-4">
          <h3 className="font-display text-lg font-medium">{bucket.name ?? "Untitled Bucket"}</h3>
          <div className="mt-2 flex flex-col gap-2">
            <span className="grid grid-cols-12 items-center rounded-md border p-2">
              <LinkedInIcon className="col-span-1 size-6" />
              <span className="col-span-5 text-sm">Status badges</span>
              <span className="col-span-3 text-sm">13 Pending</span>
              <span className="col-span-3 text-sm">145,234 Approved</span>
            </span>
            <span className="grid grid-cols-12 items-center rounded-md border p-2">
              <RedditIcon className="col-span-1 size-6" />
              <span className="col-span-5 text-sm">Status badges</span>
              <span className="col-span-3 text-sm">13 Pending</span>
              <span className="col-span-3 text-sm">145,234 Approved</span>
            </span>
            <span className="grid grid-cols-12 items-center rounded-md border p-2">
              <TwitterIcon className="col-span-1 size-6" />
              <span className="col-span-5 text-sm">Status badges</span>
              <span className="col-span-3 text-sm">13 Pending</span>
              <span className="col-span-3 text-sm">145,234 Approved</span>
            </span>
          </div>

          <Link className="mt-3 ml-auto" href={`/dashboard/organization/clients/${bucket.id}`}>
            <Button variant="ghost" hoverArrow>
              View Bucket
            </Button>
          </Link>
        </div>
      </PopoverTrigger>
      <PopoverContent side="right" className="w-3xl!">
        <AgencyBucketPopover bucket={bucket} user={user} />
      </PopoverContent>
    </Popover>
  )
}
