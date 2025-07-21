import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"

export function AccountSettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Account settings</h2>
        <p className="text-muted-foreground text-sm mt-1">Update your account details below</p>
      </div>
      
      <div className="rounded-lg border bg-card">
        <div className="p-6 space-y-6">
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
        
        <div className="border-t bg-muted/50 px-6 py-4">
          <div className="flex justify-end gap-3">
            <Skeleton className="h-10 w-20" />
            <Skeleton className="h-10 w-24" />
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold">More options</h3>
          <p className="text-muted-foreground text-sm mt-1">Manage your account preferences and data</p>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
        
        <Separator className="my-8" />
        
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-destructive">Danger zone</h3>
            <p className="text-muted-foreground text-sm mt-1">Irreversible and destructive actions</p>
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