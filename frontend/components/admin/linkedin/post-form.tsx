"use client"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { getLinkedInAuthors } from "@/fetches/linkedin/getLinkedInAuthors"
import { createLinkedinPostSchema, type CreateLinkedinPostInput } from "@/lib/validations/linkedin"
import { addLinkedInPost } from "@/mutations/linkedin/addLinkedInPost"
import { countVisibleCharacters } from "@/utils/text"
import { cn } from "@/utils/ui/utils"
import { zodResolver } from "@hookform/resolvers/zod"
import { format } from "date-fns"
import { CalendarIcon, Check, ChevronDown, Plus, Search } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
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
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [isAuthorDropdownOpen, setIsAuthorDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const form = useForm<CreateLinkedinPostInput>({
    resolver: zodResolver(createLinkedinPostSchema as any),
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

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsAuthorDropdownOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const onSubmit = async (data: CreateLinkedinPostInput) => {
    setIsSubmitting(true)
    try {
      const result = await addLinkedInPost(data)
      if (result.error) {
        toast.error(result.error)
        if (result.error.includes("no longer exists")) {
          await fetchAuthors()
        }
      } else {
        toast.success("Post created successfully")
        form.reset({
          content: "",
          authorId: "",
          postId: "",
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

  const selectedAuthor = authors.find((a) => a.id === form.watch("authorId"))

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
                    <div className="relative flex-1" ref={dropdownRef}>
                      <FormControl>
                        <Button
                          type="button"
                          variant="outline"
                          role="combobox"
                          onClick={() => setIsAuthorDropdownOpen(!isAuthorDropdownOpen)}
                          className="w-full justify-between"
                        >
                          <div className="max-w-[300px] truncate lg:max-w-[200px] xl:max-w-[300px]">
                            {selectedAuthor ? selectedAuthor.name : "Select an author"}
                          </div>
                          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>

                      {isAuthorDropdownOpen && (
                        <div className="bg-popover text-popover-foreground animate-in fade-in-80 absolute z-50 mt-1 w-full rounded-md border shadow-md outline-none">
                          <div className="p-2">
                            <div className="relative mb-2">
                              <Search className="text-muted-foreground absolute top-1/2 left-2 h-4 w-4 -translate-y-1/2" />
                              <Input
                                placeholder="Search authors..."
                                value={authorSearch}
                                onChange={(e) => setAuthorSearch(e.target.value)}
                                className="h-8 pl-8"
                                onClick={(e) => e.stopPropagation()}
                              />
                            </div>

                            <div className="max-h-[300px] overflow-y-auto">
                              {loadingAuthors ? (
                                <div className="text-muted-foreground py-6 text-center text-sm">
                                  Loading authors...
                                </div>
                              ) : filteredAuthors.length === 0 ? (
                                <div className="text-muted-foreground py-6 text-center text-sm">
                                  {authorSearch ? "No authors found" : "No authors available"}
                                </div>
                              ) : (
                                filteredAuthors.map((author) => (
                                  <div
                                    key={author.id}
                                    onClick={() => {
                                      field.onChange(author.id)
                                      setIsAuthorDropdownOpen(false)
                                      setAuthorSearch("")
                                    }}
                                    className={cn(
                                      "hover:bg-accent hover:text-accent-foreground relative flex cursor-pointer items-center rounded-sm px-2 py-2 text-sm outline-none select-none",
                                      field.value === author.id && "bg-accent",
                                    )}
                                  >
                                    <div className="flex flex-1 flex-col gap-1">
                                      <div className="font-medium">{author.name}</div>
                                      <div className="text-muted-foreground text-xs">
                                        {author.title}
                                      </div>
                                    </div>
                                    {field.value === author.id && (
                                      <Check className="ml-2 h-4 w-4 shrink-0" />
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      )}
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
                  <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          type="button"
                          variant="outline"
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
                    <PopoverContent
                      className="w-auto animate-none p-0"
                      align="start"
                      sideOffset={4}
                    >
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={(date) => {
                          field.onChange(date || new Date())
                          setDatePickerOpen(false)
                        }}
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
              render={({ field }) => {
                const visibleCharCount = countVisibleCharacters(field.value)
                const maxChars = 3000
                const percentage = (visibleCharCount / maxChars) * 100
                const isNearLimit = percentage >= 90
                const isOverLimit = visibleCharCount > maxChars

                return (
                  <FormItem>
                    <FormLabel>Post Content</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Enter the LinkedIn post content..."
                        className="min-h-[200px]"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription
                      className={cn(
                        isOverLimit && "text-destructive",
                        isNearLimit && !isOverLimit && "text-yellow-600",
                      )}
                    >
                      {visibleCharCount.toLocaleString()} / {maxChars.toLocaleString()} characters
                      used
                      {isNearLimit && !isOverLimit && " • Approaching limit"}
                      {isOverLimit && " • Exceeds limit"}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )
              }}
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
