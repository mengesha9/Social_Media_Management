# Character Refinement System

## Overview

The character refinement system is an iterative process that improves AI character files by generating example posts and comparing them to real tweets using multiple evaluation metrics.

## Major Update: Natural Generation

The system now supports two generation approaches:

### 1. **Natural Generation** (Recommended)

Uses all character attributes holistically:

- **Lore-based**: Draws from personal stories and experiences
- **Knowledge-based**: Leverages expertise domains
- **Topic-based**: Natural discussion of interests
- **Style-focused**: Follows writing patterns
- **Mixed**: Combines multiple attributes naturally

### 2. **Adjective-based Generation** (Legacy)

The original approach that generates posts as "{adjective} about {topic}"

## Process Workflow

```
1. Initial Character Creation (from tweets)
   ↓
2. Generate System Prompt (NEW)
   ↓
3. Generate Example Posts (Natural or Adjective-based)
   ↓
4. Multi-Metric Evaluation
   - Cosine Similarity (40%)
   - BERT Score (30%)
   - Style Consistency (30%)
   ↓
5. Create Improvement Suggestions
   ↓
6. Apply Refinements
   ↓
7. Repeat 3-5 times
```

## Character Attributes

The system now fully utilizes:

- **System Prompt**: Core personality definition
- **Bio**: Who they are
- **Lore**: Personal stories and experiences
- **Knowledge**: Areas of expertise
- **Topics**: What they discuss
- **Style**: How they write
  - `style.all`: General patterns
  - `style.post`: Post-specific patterns
  - `style.chat`: Conversational patterns
- **Adjectives**: Personality traits
- **PostExamples**: Real tweet examples

## Natural Generation Strategies

### 1. Lore-Based Posts

```
Context: "Founded three startups before age 25"
Guidance: "Share a thought related to this experience"
Result: Natural reflection on entrepreneurship
```

### 2. Knowledge-Based Posts

```
Context: "Machine learning and AI systems"
Guidance: "Share an insight about this expertise"
Result: Authentic technical observation
```

### 3. Topic-Based Posts

```
Context: "Future of work"
Guidance: "Share your perspective on this topic"
Result: Natural opinion in their voice
```

### 4. Style-Focused Posts

```
Context: "Use metaphors; Start with questions; Be conversational"
Guidance: "Create a post following these guidelines"
Result: Style-consistent content
```

### 5. Mixed Strategy

Combines bio, adjectives, and topics for rich, varied content.

## Usage

### Enable Natural Generation (Default)

```typescript
const refined = await refineCharacterFile(
  initialCharacterFileData,
  realTweets,
  { name, twitterUsername },
  {
    useNaturalGeneration: true, // Default
    loopCount: 3,
  }
);
```

### Use Legacy Adjective-Based Generation

```typescript
const refined = await refineCharacterFile(
  initialCharacterFileData,
  realTweets,
  { name, twitterUsername },
  {
    useNaturalGeneration: false,
    loopCount: 3,
  }
);
```

## Current Status

- **Refinement Loops**: 3 iterations (reduced from 5 for speed)
- **Posts per Adjective**: 2 (reduced from 5)
- **Total Adjectives**: ~17-20 per character
- **Total API Calls**: ~312 (down from 1,030+)
- **Expected Time**: 15-20 minutes (vs 45-60 minutes)

## Key Components

### 1. Post Generation (`generatePostsByAdjective.ts`)

- Generates example posts for each personality adjective
- Uses adjective-specific example tweets
- Batches requests for efficiency (5 adjectives at a time)
- Includes retry logic (3 attempts with 1s delay)

### 2. Evaluation Metrics

#### Cosine Similarity (40% weight)

- Semantic similarity using embeddings
- Compares overall meaning and content
- Good for high-level matching

#### BERT Score (30% weight)

- Token-level precision/recall/F1
- Identifies vocabulary mismatches
- Catches missing key terms

#### Style Consistency (30% weight)

- Analyzes writing patterns:
  - Tweet length and word count
  - Hashtag, mention, emoji usage
  - Punctuation patterns
  - Question/exclamation frequency

### 3. Suggestion Generation

- Uses comprehensive evaluation data
- Prioritizes improvements based on weakest metrics
- Provides specific, actionable recommendations

## Recent Improvements

### 1. Enhanced Logging

```
[Refinement] === Detailed Metric Results ===
[Cosine Similarity]:
  Score: 0.4483
  Top 3 adjectives: passionate:0.977, forward-thinking:0.870, visionary:0.845
  Bottom 3 adjectives: authentic:0.024, confident:0.045, assertive:0.089

[BERT Score (Token-Level)]:
  Score: 0.3821
  Insights:
    - Low token-level similarity - generated tweets may use different vocabulary
    - Adjectives with low precision: authentic, confident, analytical

[Style Consistency]:
  Score: 0.6234
  Tweet length: real=89 vs gen=127
  Emoji rate: real=0.15 vs gen=0.00
  Insights:
    - Tweet length mismatch
    - Real tweets use more emojis
```

### 2. Better Error Handling

- Graceful fallback for failed metrics
- Retry logic for API calls
- Continue processing even if individual metrics fail

### 3. Improved Post Generation

- Natural incorporation of personality traits
- Flexible topic handling (not forced)
- Uses adjective-specific examples

### 4. Speed Optimizations

- Batch processing (5 adjectives at once)
- Parallel API calls
- Reduced iterations and posts per adjective
- Progress tracking throughout

## Understanding Scores

### Overall Score Interpretation

- **> 80%**: Excellent match, minor refinements only
- **60-80%**: Good match, targeted improvements needed
- **40-60%**: Moderate match, significant improvements possible
- **< 40%**: Poor match, major adjustments required

### Individual Adjective Scores

- Scores vary widely by adjective
- Some adjectives naturally harder to capture
- Low scores indicate areas for improvement

## API Call Breakdown

Per refinement loop:

- 19 adjectives × 2 posts = 38 post generation calls
- 19 adjectives × 2 embeddings = 38 cosine similarity calls
- 19 adjectives × token embeddings = ~38 BERT score calls
- 2 overall embeddings = 2 calls
- 1 suggestion generation = 1 call
- 1 apply suggestions = 1 call

**Total per loop**: ~118 API calls
**Total for 3 loops**: ~354 API calls

## Troubleshooting

### "Getting cosine similarity metrics" Hang

- Usually indicates API timeout or rate limiting
- Check Together API key and limits
- Monitor logs for specific failures

### Low Scores for Specific Adjectives

- Review adjective-specific examples
- Some adjectives may be too abstract
- Consider consolidating similar adjectives

### BERT Score Failures

- Tokenizer initialization issues
- Fallback to simple tokenization active
- Check tokenizer file path in Docker

### Style Consistency Issues

- Natural variation in tweet styles
- Consider time-based style changes
- Some metrics may be too strict

## Future Improvements

1. **Adaptive Refinement**

   - Skip well-performing adjectives
   - Focus iterations on problem areas

2. **Semantic Diversity**

   - Ensure variety in generated content
   - Avoid repetitive patterns

3. **Context-Aware Generation**

   - Consider tweet threads and conversations
   - Temporal patterns and trends

4. **Performance Optimization**
   - Cache embeddings for reuse
   - Implement streaming generation
   - Database storage for intermediate results

## Configuration

Environment variables:

```bash
TOGETHER_API_KEY=your_key_here
```

Adjustable parameters in code:

- `postsPerAdjective`: Number of posts per adjective (default: 2)
- `batchSize`: Adjectives processed in parallel (default: 5)
- `loopCount`: Number of refinement iterations (default: 3)
- Metric weights in `evaluationMetrics.ts`

## Monitoring Progress

Watch for these log patterns:

```
[PostGen] Processing batch 1/4 (adjectives: visionary, innovative, collaborative, analytical, pragmatic)
[PostGen] Batch completed in 5234ms
[Refinement] Both evaluations completed in 8932ms
[Refinement] Comprehensive - Refined: 0.523, Initial: 0.448
```

This indicates healthy progress through the refinement process.
