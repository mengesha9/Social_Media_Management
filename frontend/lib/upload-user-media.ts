export async function uploadUserMediaFiles(files: File[]) {
  const formData = new FormData()
  
  files.forEach((file) => {
    formData.append("files", file)
  })

  const response = await fetch("/api/user-media/upload", {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to upload files")
  }

  const result = await response.json()
  return result
}