"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon, Search, Plus } from "lucide-react"
import { format } from "date-fns"
import { cn } from "@/utils/ui/utils"
import { addLinkedInPost } from "@/mutations/linkedin/addLinkedInPost"
import { getLinkedInAuthors } from "@/fetches/linkedin/getLinkedInAuthors"
import { createLinkedinPostSchema, type CreateLinkedinPostInput } from "@/lib/validations/linkedin"
import { toast } from "sonner"

interface Author {
  id: string
  name: string
  title: string
}

interface PostFormProps {
  onSuccess?: () => void
  onCreateAuthor?: () => void
}

export function PostForm({ onSuccess, onCreateAuthor }: PostFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [authors, setAuthors] = useState<Author[]>([])
  const [authorSearch, setAuthorSearch] = useState("")
  const [loadingAuthors, setLoadingAuthors] = useState(true)

  const form = useForm<CreateLinkedinPostInput>({
    resolver: zodResolver(createLinkedinPostSchema),
    defaultValues: {
      content: "",
      authorId: "",
      postId: "",
      postedAt: new Date(),
    },
  })

  const fetchAuthors = async (search?: string) => {
    try {
      setLoadingAuthors(true)
      const result = await getLinkedInAuthors(search)
      if (result.data) {
        setAuthors(result.data)
      }
    } catch (error) {
      console.error("Error fetching authors:", error)
    } finally {
      setLoadingAuthors(false)
    }
  }

  useEffect(() => {
    fetchAuthors()
  }, [])

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (authorSearch) {
        fetchAuthors(authorSearch)
      } else {
        fetchAuthors()
      }
    }, 300)

    return () => clearTimeout(timeout)
  }, [authorSearch])

  const onSubmit = async (data: CreateLinkedinPostInput) => {
    setIsSubmitting(true)
    try {
      const result = await addLinkedInPost(data)
      if (result.error) {
        toast.error(result.error)
        // If author no longer exists, refetch the author list
        if (result.error.includes("no longer exists")) {
          await fetchAuthors()
        }
      } else {
        toast.success("Post created successfully")
        form.reset({
          content: "",
          authorId: "",
          postedAt: new Date(),
        })
        onSuccess?.()
      }
    } catch (error) {
      toast.error("An unexpected error occurred")
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredAuthors = authors.filter((author) =>
    author.name.toLowerCase().includes(authorSearch.toLowerCase()),
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create New Post</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="authorId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Author</FormLabel>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Select 
                        onValueChange={field.onChange} 
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select an author" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <div className="p-2">
                            <div className="relative">
                              <Search className="text-muted-foreground absolute top-1/2 left-2 h-4 w-4 -translate-y-1/2" />
                              <Input
                                placeholder="Search authors..."
                                value={authorSearch}
                                onChange={(e) => setAuthorSearch(e.target.value)}
                                className="h-8 pl-8"
                              />
                            </div>
                          </div>
                          {loadingAuthors ? (
                            <SelectItem value="loader_item" disabled>
                              Loading authors...
                            </SelectItem>
                          ) : filteredAuthors.length === 0 ? (
                            <SelectItem value="no_authors_item" disabled>
                              {authorSearch ? "No authors found" : "No authors available"}
                            </SelectItem>
                          ) : (
                            filteredAuthors.map((author) => (
                              <SelectItem key={author.id} value={author.id}>
                                <div>
                                  <div className="font-medium">{author.name}</div>
                                  <div className="text-muted-foreground text-xs">
                                    {author.title}
                                  </div>
                                </div>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={onCreateAuthor}
                      title="Create new author"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <FormDescription>Select an existing author or create a new one.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="postedAt"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Posted Date</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !field.value && "text-muted-foreground",
                          )}
                        >
                          {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormDescription>
                    When was this post originally published on LinkedIn?
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="postId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Post ID</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter the LinkedIn post ID..." {...field} />
                  </FormControl>
                  <FormDescription>The ID of the post on LinkedIn.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Post Content</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Enter the LinkedIn post content..."
                      className="min-h-[200px]"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>{field.value.length}/3000 characters</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? "Creating Post..." : "Create Post"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
