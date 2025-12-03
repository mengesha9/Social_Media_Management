import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"

export function AccountSettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Account settings</h2>
        <p className="text-muted-foreground mt-1 text-sm">Update your account details below</p>
      </div>

      <div className="bg-card rounded-lg border">
        <div className="space-y-6 p-6">
          <div className="space-y-2">
            <label className="text-sm font-medium">Full name</label>
            <Skeleton className="h-10 w-full max-w-md" />
          </div>

          <Separator />

          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <Skeleton className="h-10 w-full max-w-md" />
          </div>
        </div>

        <div className="bg-muted/50 border-t px-6 py-4">
          <div className="flex justify-end gap-3">
            <Skeleton className="h-10 w-20" />
            <Skeleton className="h-10 w-24" />
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold">More options</h3>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage your account preferences and data
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>

        <Separator className="my-8" />

        <div className="space-y-4">
          <div>
            <h3 className="text-destructive text-lg font-semibold">Danger zone</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              Irreversible and destructive actions
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-28" />
          </div>
        </div>
      </div>
    </div>
  )
}
