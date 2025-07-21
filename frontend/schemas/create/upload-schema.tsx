import z from "zod"

export const MAX_TOTAL_FILE_SIZE = 500 * 1024 * 1024 // 500MB total for all files
export const MAX_SINGLE_FILE_SIZE = 5 * 1024 * 1024 // 5MB per file
export const MAX_FILES_COUNT = 4

export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"]

const checkImageDimensions = (file: File): Promise<{ width: number; height: number }> => {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      resolve({ width: img.width, height: img.height })
    }
    img.onerror = () => {
      reject(new Error("Failed to load image"))
    }
    img.src = URL.createObjectURL(file)
  })
}

export const imageFileSchema = z
  .instanceof(File)
  .refine((file) => {
    return ACCEPTED_IMAGE_TYPES.includes(file.type)
  }, "Image files must be PNG, JPEG, JPG, or WEBP")
  .refine(
    (file) => {
      return file.size <= MAX_SINGLE_FILE_SIZE
    },
    `Single file size must be less than ${MAX_SINGLE_FILE_SIZE / (1024 * 1024)}MB`,
  )
  .refine(async (file) => {
    try {
      const { width, height } = await checkImageDimensions(file)
      return width >= 400 && height >= 400
    } catch {
      return false
    }
  }, "Image dimensions must be at least 400x400 pixels")
  .refine(async (file) => {
    try {
      const { width, height } = await checkImageDimensions(file)
      return width <= 8000 && height <= 8000
    } catch {
      return false
    }
  }, "Image dimensions must be at most 8000x8000 pixels")

export const uploadedFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  path: z.string(),
  size: z.number(),
  signedUrl: z.string().optional(),
})

export const contextAndImageSchema = z
  .object({
    context: z.string().optional(),
    imageFiles: z.array(imageFileSchema).optional(),
    filesToPost: z.array(uploadedFileSchema).optional(),
  })
  .refine(
    (data) => {
      return data.context?.length && data.context.length > 0
    },
    {
      message: `Context must be provided`,
      path: ["context"],
    },
  )
  .refine(
    (data) => {
      const hasFilesToPost = data.filesToPost?.length && data.filesToPost.length > 0
      return hasFilesToPost
    },
    {
      message: `At least one file must be selected`,
      path: ["filesToPost"],
    },
  )
  .refine(
    (data) => {
      if (!data.filesToPost || data.filesToPost.length === 0) return true
      return data.filesToPost.length <= MAX_FILES_COUNT
    },
    {
      message: `Maximum ${MAX_FILES_COUNT} files allowed`,
      path: ["filesToPost"],
    },
  )
  .refine(
    (data) => {
      if (!data.filesToPost || data.filesToPost.length === 0) return true
      const totalSize = data.filesToPost.reduce((total, file) => total + file.size, 0)
      return totalSize <= MAX_TOTAL_FILE_SIZE
    },
    {
      message: `Total file size must be less than ${MAX_TOTAL_FILE_SIZE / 1024}kb`,
      path: ["filesToPost"],
    },
  )

// max 2 images, each image must be less than 5mb
// max 1000 characters

export const createOneOffPostSchema = z.object({
  text: z.string().max(1000, { message: "Maximum 1000 characters allowed" }),
  images: z
    .array(z.union([uploadedFileSchema, imageFileSchema]))
    .max(2, { message: "Maximum 2 images allowed" })
    .refine(
      (images) => {
        const fileNames = images.map((img) => img.name)
        return new Set(fileNames).size === fileNames.length
      },
      { message: "Duplicate images are not allowed" },
    ),
})
