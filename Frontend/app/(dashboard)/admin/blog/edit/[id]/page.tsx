import { getBlogPostForEdit } from "@/fetches/blog/blog-fetches"
import { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"
import { EditBlogPostForm } from "./components/edit-blog-post-form"

type BlogPost = NonNullable<
  Awaited<ReturnType<typeof getBlogPostForEdit>>["data"]
>

function EditBlogPostSkeleton() {
  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center justify-center py-12">
        <div className="space-y-4 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin" />
          <p className="text-muted-foreground">Loading blog post...</p>
        </div>
      </div>
    </div>
  )
}

async function EditBlogPostContent({ id }: { id: string }) {
  const { data: post, error } = await getBlogPostForEdit(id)

  if (error || !post) {
    return (
      <div className="container mx-auto max-w-5xl px-4 py-8">
        <div className="py-12 text-center">
          <h1 className="text-destructive mb-4 text-2xl font-bold">Error</h1>
          <p className="text-muted-foreground mb-6">
            {error || "Failed to load blog post"}
          </p>
          <Button asChild>
            <Link href="/admin/blog">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Blog Management
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  return <EditBlogPostForm post={post} />
}

export default function EditBlogPostPage({
  params,
}: {
  params: { id: string }
}) {
  return (
    <Suspense fallback={<EditBlogPostSkeleton />}>
      <EditBlogPostContent id={params.id} />
    </Suspense>
  )
}
