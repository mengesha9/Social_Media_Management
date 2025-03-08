import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { faqContent } from "@/lib/types/docs"

export default function FAQContent({ data }: { data: faqContent }) {
  return (
    <Accordion type="single" collapsible>
      <AccordionItem
        value={data.question}
        className="border border-gray-200 rounded-lg shadow-sm bg-white p-2 mb-1"
      >
        <AccordionTrigger className="px-2 hover:no-underline">
          {data.question}
        </AccordionTrigger>
        <AccordionContent className="px-2">{data.answer}</AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
