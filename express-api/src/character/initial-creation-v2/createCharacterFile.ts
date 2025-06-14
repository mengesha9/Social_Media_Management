type CreateCharacterFileParams = {
  twitterAccounts: {}
}

export default async function createCharacterFile(
  data: CreateCharacterFileParams
) {
  return {
    name: "John Doe",
    bio: "I am a software engineer",
    style: "I am a software engineer",
  }
}
