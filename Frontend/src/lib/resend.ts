import { Resend } from "resend"

// Create a mock Resend for development
class MockResend {
  emails = {
    send: async (options: {
      from: string
      to: string | string[]
      subject: string
      html?: string
      text?: string
      attachments?: Array<{
        filename: string
        content: string | Buffer
      }>
      headers?: Record<string, string>
    }) => {
      console.log("MOCK EMAIL SEND:", options)
      return {
        data: { id: "mock-email-id" },
        error: null,
      }
    },
  }
}

// Use real Resend in production, mock in development
export const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : (new MockResend() as unknown as Resend)
