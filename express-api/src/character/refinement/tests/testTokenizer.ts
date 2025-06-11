import {
  initializeBertTokenizer,
  tokenizeText,
  tokenizeBatch,
  getTokenIds,
  decodeTokenIds,
} from "../newLoop/tokenizer/bertTokenizer.js";

async function testTokenizer() {
  console.log("🧪 Testing BERT Tokenizer\n");

  try {
    // Test 1: Initialize tokenizer
    console.log("1️⃣ Testing tokenizer initialization...");
    await initializeBertTokenizer();
    console.log("✅ Tokenizer initialized successfully\n");

    // Test 2: Tokenize single text
    console.log("2️⃣ Testing single text tokenization...");
    const text = "Hello, how are you today?";
    const tokens = await tokenizeText(text);
    console.log(`Input: "${text}"`);
    console.log(`Tokens: [${tokens.join(", ")}]`);
    console.log(`Token count: ${tokens.length}\n`);

    // Test 3: Tokenize batch
    console.log("3️⃣ Testing batch tokenization...");
    const texts = [
      "The quick brown fox",
      "jumps over the lazy dog",
      "Machine learning is amazing!",
    ];
    const batchTokens = await tokenizeBatch(texts);
    texts.forEach((text, i) => {
      console.log(`Text ${i + 1}: "${text}"`);
      console.log(`Tokens: [${batchTokens[i].join(", ")}]`);
    });
    console.log();

    // Test 4: Get token IDs
    console.log("4️⃣ Testing token ID extraction...");
    const testText = "BERT tokenization test";
    const tokenIds = await getTokenIds(testText);
    console.log(`Text: "${testText}"`);
    console.log(`Token IDs: [${tokenIds.join(", ")}]`);
    console.log();

    // Test 5: Decode token IDs
    console.log("5️⃣ Testing token ID decoding...");
    // Using common BERT token IDs
    const sampleIds = [2054, 2003, 1037, 3231]; // "what is a test"
    const decodedText = await decodeTokenIds(sampleIds);
    console.log(`Token IDs: [${sampleIds.join(", ")}]`);
    console.log(`Decoded text: "${decodedText}"`);
    console.log();

    // Test 6: Special tokens handling
    console.log("6️⃣ Testing special tokens...");
    const specialText = "[CLS] Hello world [SEP]";
    const specialTokens = await tokenizeText(specialText);
    const specialIds = await getTokenIds(specialText);
    console.log(`Text with special tokens: "${specialText}"`);
    console.log(`Tokens: [${specialTokens.join(", ")}]`);
    console.log(`IDs: [${specialIds.join(", ")}]`);

    // Decode with and without special tokens
    const withSpecial = await decodeTokenIds(specialIds, false);
    const withoutSpecial = await decodeTokenIds(specialIds, true);
    console.log(`Decoded with special tokens: "${withSpecial}"`);
    console.log(`Decoded without special tokens: "${withoutSpecial}"`);

    console.log("\n✅ All tokenizer tests passed!");
  } catch (error) {
    console.error("❌ Test failed:", error);
    process.exit(1);
  }
}

// Run the test
testTokenizer().catch(console.error);
