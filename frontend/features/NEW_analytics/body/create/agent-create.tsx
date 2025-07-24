"use client"

import React, { useRef } from "react"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Plus, X, Image as ImageIcon, Loader2 } from "lucide-react"
import { AgentCreateProvider, useAgentCreate } from "./agent-create-provider"
import { Textarea } from "@/components/ui/textarea"
import { contextAndImageSchema } from "@/schemas/create/upload-schema"
import { z } from "zod"


function AgentCreateContent() {
  const {
    form,
    sessionStorageFiles,
    imagePreviews,
    uploadingFiles,
    addImageFile,
    removeImageFile,
  } = useAgentCreate()

  const imageFileInputRef = useRef<HTMLInputElement>(null)

  const openImageFileDialog = () => {
    imageFileInputRef.current?.click()
  }   

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    addImageFile(event)
    if (imageFileInputRef.current) {
      imageFileInputRef.current.value = ''
    }
  }

  const onSubmit = async (data: z.infer<typeof contextAndImageSchema>) => {
    // const url = 'abc.com'
    // const response = await fetch(url, {
    //   method: "POST",
    //   body: JSON.stringify({
    //     context: data.context,
    //     imageIds: uploadedFiles.map((file) => file.id), !!!!!
    //   }),
    // })
    // const result = await response.json()
    console.log(data)
  }

  const isFileUploading = (fileName: string) => {
    return uploadingFiles.includes(fileName)
  }

  return (
    <div className="flex flex-col p-4">
      <Form {...form}>
        <form className="flex flex-col gap-6 pb-8" onSubmit={form.handleSubmit(onSubmit)}>
          {/* Context Section */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-medium">Context</h2>
            </div>
            <FormField
              control={form.control}
              name="context"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea
                      value={field?.value}
                      onChange={field.onChange}
                      placeholder="Give your agent some context about the images"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="context"
              render={() => (
                <FormMessage />
              )}
            />
          </div>

          {/* Images Section */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-medium">Images</h2>
              <FormField
                control={form.control}
                name="imageFiles"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        ref={imageFileInputRef}
                        type="file"
                        multiple
                        accept=".png,.jpeg,.jpg,.webp"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openImageFileDialog}
                className="h-7 w-7 p-0"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
                Give your agent vision
            </p>
            <FormField
              control={form.control}
              name="imageFiles"
              render={() => (
                <FormMessage />
              )}
            />
          </div>

          <Card>
            <CardContent>
              {sessionStorageFiles.length > 0 ? (
                  <div className="flex overflow-x-auto gap-3">
                    {sessionStorageFiles.map((file, index) => (
                      <div
                        key={index}
                        className="flex-shrink-0 w-48 h-60 border rounded-lg overflow-hidden relative bg-gray-50 hover:bg-gray-100 transition-colors"
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeImageFile(index)}
                          className="absolute top-1 right-1 h-6 w-6 p-0 hover:bg-red-100 z-10"
                          disabled={isFileUploading(file.name)}
                        >
                          <X className="h-3 w-3 text-red-500" />
                        </Button>
                        <div className="w-full h-full flex flex-col">
                          <div className="flex-1 relative">
                            {imagePreviews[index] ? (
                              <img
                                src={imagePreviews[index]}
                                alt={file.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                <ImageIcon className="h-8 w-8 text-gray-400" />
                              </div>
                            )}
                            {isFileUploading(file.name) && (
                              <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                                <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                              </div>
                            )}
                          </div>
                          <div className="p-2 bg-white">
                            <p className="text-xs text-gray-600 font-medium truncate">
                              {file.name}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
              ) : (
                <p className="text-sm text-center text-muted-foreground">No files selected</p>
              )}
            </CardContent>
          </Card>

          <Button type="submit" className="w-full" disabled={!form.formState.isValid}>
            Create Post
          </Button>
        </form>
      </Form>
    </div>
  )
}

export default function AgentCreate() {
  return (
    <AgentCreateProvider>
      <AgentCreateContent />
    </AgentCreateProvider>
  )
}
