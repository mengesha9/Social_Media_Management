import { useCollection } from "@/context/admin/collection-provider"

export default function CharacterSheet() {
  const { characterSheet } = useCollection()

  return (
    <div className="p-3">
      <p>{characterSheet?.id}</p>
      <p>{characterSheet?.adjectives}</p>
      <p>{characterSheet?.bio}</p>
      <p>{characterSheet?.knowledge}</p>
      <p>{characterSheet?.lore}</p>
      <p>{characterSheet?.generalStyle}</p>
      <p>{characterSheet?.chatStyle}</p>
      <p>{characterSheet?.postStyle}</p>
      <p>{characterSheet?.topics}</p>
      <p>{characterSheet?.postExamples}</p>
      <p>{characterSheet?.plugins}</p>
      <p>
        {characterSheet?.messageExamples?.map(
          (example) => `${example.user}: ${example.content.text}`
        )}
      </p>
      <p>{characterSheet?.systemPrompt}</p>
    </div>
  )
}
