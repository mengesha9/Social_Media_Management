import Image from "next/image"

import { imageContent } from "@/lib/types/docs"

import ParagraphContent from "@/components/docs/contents/paragraph-content"

type ImageContentProps = {
  data: imageContent
}

export default function ImageContent({ data }: ImageContentProps) {
  return (
    <div className="flex flex-col gap-2 w-full p-2 border border-gray-200 rounded-md">
      <div className="w-full max-h-[500px] overflow-hidden rounded-md">
        <Image
          src={data.url}
          alt={data.alt}
          width={data.width}
          height={data.height}
          className="w-full h-auto"
        />
      </div>
      <div className="flex flex-col items-center my-2">
        <ParagraphContent
          type="paragraph"
          data={{ format: "markdown", text: data.caption }}
        />
      </div>
    </div>
  )
}
