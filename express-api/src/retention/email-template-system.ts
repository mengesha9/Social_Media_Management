import { escape } from "html-escaper"

interface BaseEmailData {
  email: string
  fullName: string
}

interface EmailTemplate {
  subject: string
  html: string
}

export class EmailTemplateSystem {
  private static readonly APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  private static readonly LOGO_URL = "https://heysquib.com/branding/internal/logo.png"
  
  private static escapeUserContent(data: Record<string, any>): Record<string, any> {
    const escaped: Record<string, any> = {}
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === "string") {
        escaped[key] = escape(value)
      } else if (typeof value === "object" && value !== null) {
        escaped[key] = this.escapeUserContent(value)
      } else {
        escaped[key] = value
      }
    }
    return escaped
  }

  static generateEmailTemplate(
    templateName: string,
    data: Record<string, any>
  ): EmailTemplate {
    // Escape all user-provided content
    const safeData = this.escapeUserContent(data)
    
    switch (templateName) {
      case "retention_no_agent":
        return this.retentionNoAgentTemplate(safeData)
      case "retention_draft_incomplete":
        return this.retentionDraftIncompleteTemplate(safeData)
      case "post_approval_reminder":
        return this.postApprovalReminderTemplate(safeData)
      case "weekly_scheduling":
        return this.weeklySchedulingTemplate(safeData)
      case "first_action":
        return this.firstActionTemplate(safeData)
      default:
        throw new Error(`Unknown email template: ${templateName}`)
    }
  }

  private static baseTemplate(content: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f9fafb;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 40px 20px;">
          <div style="text-align: left; margin-bottom: 30px;">
            <img src="${this.LOGO_URL}" 
                 alt="Squib Logo" 
                 style="width: 90px; height: auto; max-width: 100%;" />
          </div>
          ${content}
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
          <p style="color: #6b7280; font-size: 14px; text-align: center;">
            Cheers,<br>
            Matt & The Squib Team<br>
            <a href="${this.APP_URL}" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
          </p>
          <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
            <a href="${this.APP_URL}/dashboard/settings/account" style="color: #9ca3af;">Manage email settings</a>
          </p>
        </div>
      </body>
      </html>
    `
  }

  private static retentionNoAgentTemplate(data: any): EmailTemplate {
    return {
      subject: "🚀 You're Missing Out on AI-Powered Social Media Magic!",
      html: this.baseTemplate(`
        <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
          Hey ${data.fullName}, Your AI Agents Are Waiting! 🤖
        </h1>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
          We noticed you signed up for Squib ${data.daysSinceSignup} days ago but haven't created your first AI agent yet. 
          You're missing out on the magic of automated social media!
        </p>
        
        <!-- Rest of template content... -->
      `)
    }
  }

  private static retentionDraftIncompleteTemplate(data: any): EmailTemplate {
    return {
      subject: `🎯 Your AI agent "${data.agentName}" is almost ready!`,
      html: this.baseTemplate(`
        <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
          ${data.fullName}, "${data.agentName}" is waiting to go live! 🚀
        </h1>
        
        <!-- Rest of template content... -->
      `)
    }
  }

  private static postApprovalReminderTemplate(data: any): EmailTemplate {
    return {
      subject: `${data.agentName} has ${data.pendingPostsCount} posts waiting for your approval 📝`,
      html: this.baseTemplate(`
        <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
          ${data.agentName} is waiting for your approval! 🤖
        </h1>
        
        <!-- Rest of template content... -->
      `)
    }
  }

  private static weeklySchedulingTemplate(data: any): EmailTemplate {
    return {
      subject: "🗓️ Don't Forget to Schedule Your Week's Posts!",
      html: this.baseTemplate(`
        <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
          ${data.fullName}, Ready to Plan Your Week? 📅
        </h1>
        
        <!-- Rest of template content... -->
      `)
    }
  }

  private static firstActionTemplate(data: any): EmailTemplate {
    return {
      subject: `🎉 ${data.agentName} just made their first post!`,
      html: this.baseTemplate(`
        <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
          Your Agent is Live! 🚀
        </h1>
        
        <!-- Rest of template content... -->
      `)
    }
  }
}