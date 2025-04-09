import Image from "next/image"

import { imageContent } from "@/types/docs"

import ParagraphContent from "@/features/docs/contents/paragraph-content"

type ImageContentProps = {
  data: imageContent
}

export default function ImageContent({ data }: ImageContentProps) {
  return (
    <div className="flex w-full flex-col gap-2 rounded-md border border-gray-200 p-2">
      <div className="max-h-[500px] w-full overflow-hidden rounded-md">
        <Image
          src={data.url}
          alt={data.alt}
          width={data.width}
          height={data.height}
          className="h-auto w-full"
        />
      </div>
      <div className="my-2 flex flex-col items-center">
        <ParagraphContent
          type="paragraph"
          data={{ format: "markdown", text: data.caption }}
        />
      </div>
    </div>
  )
}
