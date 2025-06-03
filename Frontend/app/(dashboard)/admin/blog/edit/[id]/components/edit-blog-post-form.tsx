"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { updateBlogPost } from "@/mutations/blog/updateBlogPost"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { FileText, Eye, Save, Send, ArrowLeft, Wand2 } from "lucide-react"
import { getBlogPostForEdit } from "@/fetches/blog/blog-fetches"

const blogPostSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title must be under 200 characters"),
  slug: z
    .string()
    .min(1, "Slug is required")
    .max(200, "Slug must be under 200 characters"),
  content: z.string().min(10, "Content must be at least 10 characters"),
  excerpt: z
    .string()
    .max(500, "Excerpt must be under 500 characters")
    .optional(),
  metaTitle: z
    .string()
    .max(60, "Meta title should be under 60 characters")
    .optional(),
  metaDescription: z
    .string()
    .max(160, "Meta description should be under 160 characters")
    .optional(),
  keywords: z.string().optional(),
  featuredImage: z
    .string()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal("")),
  featuredImageAlt: z
    .string()
    .max(200, "Alt text must be under 200 characters")
    .optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  isPublished: z.boolean(),
})

type BlogPostFormData = z.infer<typeof blogPostSchema>
type BlogPost = NonNullable<
  Awaited<ReturnType<typeof getBlogPostForEdit>>["data"]
>

interface EditBlogPostFormProps {
  post: BlogPost
}

export function EditBlogPostForm({ post }: EditBlogPostFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeTab, setActiveTab] = useState("content")

  const form = useForm<BlogPostFormData>({
    resolver: zodResolver(blogPostSchema),
    defaultValues: {
      title: post.title,
      slug: post.slug,
      content: post.content,
      excerpt: post.excerpt || "",
      metaTitle: post.metaTitle || "",
      metaDescription: post.metaDescription || "",
      keywords: post.keywords || "",
      featuredImage: post.featuredImage || "",
      featuredImageAlt: post.featuredImageAlt || "",
      category: post.category || "",
      tags: post.tags || "",
      isPublished: post.isPublished ?? false,
    },
  })

  const { watch, setValue } = form
  const watchedTitle = watch("title")
  const watchedContent = watch("content")
  const watchedExcerpt = watch("excerpt")
  const watchedIsPublished = watch("isPublished")

  // Auto-generate slug from title
  const generateSlug = () => {
    const slug = watchedTitle
      .toLowerCase()
      .replace(/[^\w\s-]/g, "") // Remove special characters
      .replace(/\s+/g, "-") // Replace spaces with hyphens
      .replace(/-+/g, "-") // Replace multiple hyphens with single
      .trim()
    setValue("slug", slug)
  }

  // Auto-generate meta title and description
  const generateMetaData = () => {
    if (watchedTitle && !form.getValues("metaTitle")) {
      setValue("metaTitle", watchedTitle.slice(0, 60))
    }
    if (watchedExcerpt && !form.getValues("metaDescription")) {
      setValue("metaDescription", watchedExcerpt.slice(0, 160))
    } else if (watchedContent && !form.getValues("metaDescription")) {
      const plainText = watchedContent.replace(/<[^>]*>/g, "").slice(0, 160)
      setValue("metaDescription", plainText)
    }
  }

  const onSubmit = async (data: BlogPostFormData, publishNow = false) => {
    setIsSubmitting(true)

    try {
      const result = await updateBlogPost({
        id: post.id,
        ...data,
        isPublished: publishNow || data.isPublished,
      })

      if (result.error) {
        form.setError("root", { message: result.error })
      } else {
        router.push("/admin/blog")
      }
    } catch {
      form.setError("root", { message: "An unexpected error occurred" })
    }

    setIsSubmitting(false)
  }

  const handleSaveDraft = () =>
    onSubmit({ ...form.getValues(), isPublished: false }, false)
  const handlePublish = () =>
    onSubmit({ ...form.getValues(), isPublished: true }, true)

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.push("/admin/blog")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-foreground text-3xl font-bold">
              Edit Blog Post
            </h1>
            <p className="text-muted-foreground">
              Update and manage your blog content
            </p>
          </div>
        </div>
        <Badge
          variant={watchedIsPublished ? "default" : "outline"}
          className="text-sm"
        >
          <FileText className="mr-1 h-3 w-3" />
          {watchedIsPublished ? "Published" : "Draft"}
        </Badge>
      </div>

      <Form {...form}>
        <form className="space-y-8">
          {/* Error Display */}
          {form.formState.errors.root && (
            <Card className="border-destructive/50 bg-destructive/10">
              <CardContent className="pt-6">
                <p className="text-destructive text-sm">
                  {form.formState.errors.root.message}
                </p>
              </CardContent>
            </Card>
          )}

          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="space-y-6"
          >
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger
                value="content"
                className="data-[state=active]:bg-background"
              >
                <FileText className="mr-2 h-4 w-4" />
                Content
              </TabsTrigger>
              <TabsTrigger
                value="seo"
                className="data-[state=active]:bg-background"
              >
                <Eye className="mr-2 h-4 w-4" />
                SEO & Meta
              </TabsTrigger>
              <TabsTrigger
                value="media"
                className="data-[state=active]:bg-background"
              >
                <Save className="mr-2 h-4 w-4" />
                Media & Tags
              </TabsTrigger>
              <TabsTrigger
                value="preview"
                className="data-[state=active]:bg-background"
              >
                <Eye className="mr-2 h-4 w-4" />
                Preview
              </TabsTrigger>
            </TabsList>

            {/* Content Tab */}
            <TabsContent value="content" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Basic Information</CardTitle>
                  <CardDescription>
                    The main content and basic details for your blog post
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Title and Slug */}
                  <div className="grid gap-6 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title *</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter your blog post title..."
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            {field.value?.length || 0}/200 characters
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="slug"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2">
                            Slug *
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={generateSlug}
                              disabled={!watchedTitle}
                            >
                              <Wand2 className="mr-1 h-3 w-3" />
                              Generate
                            </Button>
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="blog-post-url-slug"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            URL-friendly version of your title
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Excerpt */}
                  <FormField
                    control={form.control}
                    name="excerpt"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Excerpt</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="A brief summary of your blog post..."
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          {field.value?.length || 0}/500 characters • Optional
                          brief summary for listings
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Main Content */}
                  <FormField
                    control={form.control}
                    name="content"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Content *</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Write your blog post content here..."
                            className="min-h-[400px] font-mono text-sm"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          {field.value?.length || 0} characters • Supports HTML
                          and Markdown
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* SEO Tab */}
            <TabsContent value="seo" className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>SEO Optimization</CardTitle>
                      <CardDescription>
                        Optimize your content for search engines and social
                        media
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={generateMetaData}
                    >
                      <Wand2 className="mr-1 h-3 w-3" />
                      Auto-generate
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <FormField
                    control={form.control}
                    name="metaTitle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Meta Title</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="SEO-optimized title for search results..."
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          {field.value?.length || 0}/60 characters • Displayed
                          in search results
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="metaDescription"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Meta Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="A compelling description for search results..."
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          {field.value?.length || 0}/160 characters • Shown in
                          search engine results
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="keywords"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Keywords</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="keyword1, keyword2, keyword3"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Comma-separated keywords related to your content
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* Media & Tags Tab */}
            <TabsContent value="media" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Featured Image</CardTitle>
                  <CardDescription>
                    Add a featured image to make your post more engaging
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="featuredImage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Featured Image URL</FormLabel>
                          <FormControl>
                            <Input
                              type="url"
                              placeholder="https://example.com/image.jpg"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            URL to your featured image
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="featuredImageAlt"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Alt Text</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Describe the image for accessibility..."
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            {field.value?.length || 0}/200 characters
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Categorization</CardTitle>
                  <CardDescription>
                    Organize your content with categories and tags
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Technology, Business, etc."
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Primary category for this post
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="tags"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tags</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="react, javascript, tutorial"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Comma-separated tags
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Preview Tab */}
            <TabsContent value="preview" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Content Preview</CardTitle>
                  <CardDescription>
                    Preview how your blog post will appear to readers
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm max-w-none">
                    <h1 className="mb-4 text-2xl font-bold">
                      {watchedTitle || "Your blog post title will appear here"}
                    </h1>
                    {watchedExcerpt && (
                      <p className="text-muted-foreground mb-6 italic">
                        {watchedExcerpt}
                      </p>
                    )}
                    <Separator className="my-6" />
                    <div className="whitespace-pre-wrap">
                      {watchedContent ||
                        "Your blog post content will appear here as you type..."}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Action Buttons */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/admin/blog")}
                >
                  Cancel
                </Button>

                <div className="flex gap-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSaveDraft}
                    disabled={isSubmitting}
                  >
                    <Save className="mr-2 h-4 w-4" />
                    Save Draft
                  </Button>

                  <Button
                    type="button"
                    onClick={handlePublish}
                    disabled={isSubmitting}
                  >
                    <Send className="mr-2 h-4 w-4" />
                    {watchedIsPublished
                      ? "Update & Keep Published"
                      : "Publish Now"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </form>
      </Form>
    </div>
  )
}
