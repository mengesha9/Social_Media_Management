import { cn } from "@/utils/ui/utils"
import ReactMarkdown from "react-markdown"

interface MarkdownContentProps {
  content: string
  className?: string
}

// Function to generate ID from text
function generateId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "") // Remove special characters
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
    .trim()
}

export function MarkdownContent({ content, className }: MarkdownContentProps) {
  return (
    <div
      className={cn(
        "prose prose-neutral dark:prose-invert max-w-none",
        "prose-headings:scroll-m-20 prose-headings:font-semibold prose-headings:tracking-tight",
        "prose-h1:text-foreground prose-h1:text-4xl prose-h1:lg:text-5xl prose-h1:mb-6",
        "prose-h2:text-foreground prose-h2:text-3xl prose-h2:mb-4 prose-h2:mt-8 prose-h2:border-b prose-h2:border-border prose-h2:pb-2",
        "prose-h3:text-foreground prose-h3:text-2xl prose-h3:mb-3 prose-h3:mt-6",
        "prose-h4:text-foreground prose-h4:text-xl prose-h4:mb-2 prose-h4:mt-4",
        "prose-p:text-muted-foreground prose-p:leading-7 prose-p:mb-4",
        "prose-a:text-primary prose-a:no-underline hover:prose-a:underline hover:prose-a:text-primary-hover",
        "prose-strong:text-foreground prose-strong:font-semibold",
        "prose-ul:my-6 prose-ul:ml-6 prose-li:mt-2",
        "prose-ol:my-6 prose-ol:ml-6",
        "prose-li:text-muted-foreground",
        "prose-blockquote:border-l-4 prose-blockquote:border-border prose-blockquote:pl-6 prose-blockquote:italic prose-blockquote:text-muted-foreground",
        "prose-code:relative prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-sm prose-code:text-foreground",
        "prose-pre:overflow-x-auto prose-pre:rounded-lg prose-pre:bg-muted prose-pre:p-4",
        "prose-hr:border-border prose-hr:my-8",
        "prose-table:border-collapse prose-table:border prose-table:border-border",
        "prose-th:border prose-th:border-border prose-th:px-4 prose-th:py-2 prose-th:text-left prose-th:font-semibold prose-th:bg-muted/50 prose-th:text-foreground",
        "prose-td:border prose-td:border-border prose-td:px-4 prose-td:py-2 prose-td:text-muted-foreground",
        className,
      )}
    >
      <ReactMarkdown
        components={{
          // Custom component overrides if needed
          h1: ({ children, ...props }) => {
            const text = children?.toString() || ""
            const id = generateId(text)
            return (
              <h1
                id={id}
                className="text-foreground mb-6 text-4xl font-bold tracking-tight lg:text-5xl"
                {...props}
              >
                {children}
              </h1>
            )
          },
          h2: ({ children, ...props }) => {
            const text = children?.toString() || ""
            const id = generateId(text)
            return (
              <h2
                id={id}
                className="border-border text-foreground mt-8 mb-4 border-b pb-2 text-3xl font-semibold tracking-tight"
                {...props}
              >
                {children}
              </h2>
            )
          },
          h3: ({ children, ...props }) => {
            const text = children?.toString() || ""
            const id = generateId(text)
            return (
              <h3
                id={id}
                className="text-foreground mt-6 mb-3 text-2xl font-semibold tracking-tight"
                {...props}
              >
                {children}
              </h3>
            )
          },
          h4: ({ children, ...props }) => {
            const text = children?.toString() || ""
            const id = generateId(text)
            return (
              <h4
                id={id}
                className="text-foreground mt-4 mb-2 text-xl font-semibold tracking-tight"
                {...props}
              >
                {children}
              </h4>
            )
          },
          h5: ({ children, ...props }) => {
            const text = children?.toString() || ""
            const id = generateId(text)
            return (
              <h5
                id={id}
                className="text-foreground mt-3 mb-2 text-lg font-semibold tracking-tight"
                {...props}
              >
                {children}
              </h5>
            )
          },
          h6: ({ children, ...props }) => {
            const text = children?.toString() || ""
            const id = generateId(text)
            return (
              <h6
                id={id}
                className="text-foreground mt-3 mb-2 text-base font-semibold tracking-tight"
                {...props}
              >
                {children}
              </h6>
            )
          },
          p: ({ children, ...props }) => (
            <p className="text-muted-foreground mb-4 leading-7" {...props}>
              {children}
            </p>
          ),
          a: ({ href, children, ...props }) => (
            <a
              href={href}
              className="text-primary hover:text-primary-hover transition-colors duration-200 hover:underline"
              target={href?.startsWith("http") ? "_blank" : undefined}
              rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
              {...props}
            >
              {children}
            </a>
          ),
          ul: ({ children, ...props }) => (
            <ul className="my-6 ml-6 list-disc" {...props}>
              {children}
            </ul>
          ),
          ol: ({ children, ...props }) => (
            <ol className="my-6 ml-6 list-decimal" {...props}>
              {children}
            </ol>
          ),
          li: ({ children, ...props }) => (
            <li className="text-muted-foreground mt-2" {...props}>
              {children}
            </li>
          ),
          blockquote: ({ children, ...props }) => (
            <blockquote
              className="border-border text-muted-foreground mt-6 border-l-2 pl-6 italic"
              {...props}
            >
              {children}
            </blockquote>
          ),
          code: ({ children, className, ...props }) => {
            const isInline = !className
            if (isInline) {
              return (
                <code
                  className="bg-muted text-foreground relative rounded px-[0.3rem] py-[0.2rem] font-mono text-sm font-semibold"
                  {...props}
                >
                  {children}
                </code>
              )
            }
            return (
              <code className={className} {...props}>
                {children}
              </code>
            )
          },
          pre: ({ children, ...props }) => (
            <pre
              className="bg-muted text-foreground mt-6 mb-4 overflow-x-auto rounded-lg p-4"
              {...props}
            >
              {children}
            </pre>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
