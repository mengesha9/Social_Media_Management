import { Input } from "@/components/new-dashboard/ui/input"

export default function InputContent({ field }: { field: any }) {
  return (
    <div className="flex flex-col gap-2 w-full">
      {field.value.map((example: any, index: number) => {
        console.log(example)

        return (
          <div key={index} className="flex flex-col gap-2">
            <Input
              value={example.user}
              onChange={(e) => {
                const newItems = [...field.value]
                newItems[index].user = e.target.value
                field.onChange(newItems)
              }}
            />
            <Input
              value={example.content}
              onChange={(e) => {
                const newItems = [...field.value]
                newItems[index].content = e.target.value
                field.onChange(newItems)
              }}
            />
          </div>
        )
      })}
    </div>
  )
}
