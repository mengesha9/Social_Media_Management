import z from "zod"
import callLLM from "@squib/llm"
import { CharacterFileData } from "../createInitialCharacterFile"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const knowledgeResponseSchema = z.array(z.string())

// Helper function to extract achievements from experience descriptions
function extractAchievements(description: string): string[] {
  const achievements = []
  const achievementKeywords = ['achieved', 'improved', 'increased', 'reduced', 'implemented', 'developed', 'launched', 'managed', 'led', 'created', 'built', 'delivered', 'established', 'optimized', 'scaled']
  
  const sentences = description.split(/[.!?]+/)
  for (const sentence of sentences) {
    const lowerSentence = sentence.toLowerCase()
    if (achievementKeywords.some(keyword => lowerSentence.includes(keyword))) {
      achievements.push(sentence.trim())
    }
  }
  
  return achievements.slice(0, 3) // Limit to top 3 achievements
}

// Helper function to extract technologies from experience descriptions
function extractTechnologies(description: string): string[] {
  const techKeywords = ['react', 'javascript', 'python', 'java', 'aws', 'azure', 'kubernetes', 'docker', 'sql', 'mongodb', 'node.js', 'typescript', 'angular', 'vue', 'django', 'flask', 'spring', 'git', 'jenkins', 'terraform', 'salesforce', 'hubspot', 'slack', 'jira', 'confluence', 'figma', 'sketch', 'photoshop', 'illustrator', 'tableau', 'powerbi', 'excel', 'google analytics', 'semrush', 'ahrefs']
  
  const technologies = []
  const lowerDescription = description.toLowerCase()
  
  for (const tech of techKeywords) {
    if (lowerDescription.includes(tech)) {
      technologies.push(tech)
    }
  }
  
  return [...new Set(technologies)].slice(0, 10) // Remove duplicates and limit
}

// Helper function to extract methodologies from experience descriptions
function extractMethodologies(description: string): string[] {
  const methodKeywords = ['agile', 'scrum', 'kanban', 'waterfall', 'lean', 'six sigma', 'devops', 'ci/cd', 'tdd', 'bdd', 'design thinking', 'user experience', 'user interface', 'product management', 'project management', 'data analysis', 'machine learning', 'artificial intelligence', 'digital marketing', 'seo', 'sem', 'content marketing', 'social media', 'brand management', 'strategic planning', 'business development', 'sales', 'customer success', 'account management']
  
  const methodologies = []
  const lowerDescription = description.toLowerCase()
  
  for (const method of methodKeywords) {
    if (lowerDescription.includes(method)) {
      methodologies.push(method)
    }
  }
  
  return [...new Set(methodologies)].slice(0, 8) // Remove duplicates and limit
}

// Helper function to extract thought leadership areas from about section
function extractThoughtLeadershipAreas(about: string): string[] {
  if (!about) return []
  
  const thoughtLeadershipKeywords = ['passionate about', 'expert in', 'specializes in', 'focuses on', 'believes in', 'advocates for', 'thought leader', 'industry expert', 'consultant', 'advisor', 'mentor', 'speaker', 'author', 'researcher']
  
  const areas = []
  const sentences = about.split(/[.!?]+/)
  
  for (const sentence of sentences) {
    const lowerSentence = sentence.toLowerCase()
    if (thoughtLeadershipKeywords.some(keyword => lowerSentence.includes(keyword))) {
      areas.push(sentence.trim())
    }
  }
  
  return areas.slice(0, 5) // Limit to top 5 areas
}

export default async function generateKnowledge(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    industry: data.user.onboarding.industry,
    serviceDescription: data.user.onboarding.serviceDescription,
    background: data.user.onboarding.background,
    additionalReferencesInfo: data.user.onboarding.additionalReferencesInfo,
    linkedInSkills: null as string[] | null,
    linkedInExperienceDetails: null as any[] | null,
    linkedInAbout: null as string | null,
    linkedInEducation: null as any[] | null,
    linkedInCertifications: null as any[] | null,
    thoughtLeadershipAreas: null as string[] | null,
    twitterContent: null as string[] | null,
    fileKnowledge: data.files.knowledge,
  }

  if (data.linkedinData) {
    promptData.linkedInSkills = data.linkedinData.skills
      ? data.linkedinData.skills.split("|").filter(Boolean)
      : null

    promptData.linkedInAbout = data.linkedinData.about || null
    promptData.linkedInEducation = data.linkedinData.educations || null
    promptData.linkedInCertifications = data.linkedinData.certifications || null
    promptData.thoughtLeadershipAreas = extractThoughtLeadershipAreas(data.linkedinData.about || "")

    // Enhanced experience processing
    promptData.linkedInExperienceDetails = data.linkedinData.experiences?.map(exp => ({
      title: exp.title,
      company: exp.company,
      description: exp.description,
      skills: exp.skills?.split(" · ") || [],
      industry: exp.company || "", // Use company as industry proxy
      achievements: extractAchievements(exp.description || ""),
      technologies: extractTechnologies(exp.description || ""),
      methodologies: extractMethodologies(exp.description || ""),
      duration: exp.duration,
      isCurrent: exp.is_current,
    })) || []
  }

  if (data.tweets && data.tweets.length > 0) {
    // Get a sample of tweets to understand what they discuss
    promptData.twitterContent = data.tweets.flatMap((tweet) => tweet.selectedTweets).slice(0, 20) // Limit to prevent prompt from being too long
  }

  const prompt = `Generate comprehensive knowledge areas for ${promptData.name} that reflect their professional expertise, thought leadership capabilities, and industry authority.

<professional_profile>
Name: ${promptData.name}
Industry: ${promptData.industry || "Professional services"}
Service/Value: ${promptData.serviceDescription || "Professional expertise"}
Background: ${promptData.background || "Professional background"}
Additional Context: ${promptData.additionalReferencesInfo || ""}
</professional_profile>

<linkedin_professional_data>
${promptData.linkedInSkills ? `Core Skills: ${promptData.linkedInSkills.join(", ")}` : ""}

${promptData.linkedInAbout ? `Professional About: ${promptData.linkedInAbout}` : ""}

${promptData.thoughtLeadershipAreas && promptData.thoughtLeadershipAreas.length > 0 ? `Thought Leadership Areas: ${promptData.thoughtLeadershipAreas.join("; ")}` : ""}

Professional Experience:
${promptData.linkedInExperienceDetails?.map(exp => `
**${exp.title} at ${exp.company}** (${exp.duration})
- Role Description: ${exp.description}
- Skills Applied: ${exp.skills?.join(", ")}
- Key Achievements: ${exp.achievements?.join("; ")}
- Technologies Used: ${exp.technologies?.join(", ")}
- Methodologies Applied: ${exp.methodologies?.join(", ")}
- Industry Context: ${exp.industry}
- Current Role: ${exp.isCurrent ? "Yes" : "No"}
`).join("\n") || ""}

${promptData.linkedInEducation && promptData.linkedInEducation.length > 0 ? `
Education:
${promptData.linkedInEducation.map(edu => `- ${edu.degree} in ${edu.field_of_study} from ${edu.school} (${edu.date_range})`).join("\n")}
` : ""}

${promptData.linkedInCertifications && promptData.linkedInCertifications.length > 0 ? `
Certifications:
${promptData.linkedInCertifications.map(cert => `- ${cert.name} from ${cert.authority} (${cert.issued})`).join("\n")}
` : ""}
</linkedin_professional_data>

${promptData.twitterContent ? `
Content/Discussion Analysis:
${promptData.twitterContent.join("\n")}
` : ""}

${promptData.fileKnowledge && promptData.fileKnowledge.length > 0 ? `
Reference Files Knowledge:
${promptData.fileKnowledge.map((file, index) => `
File ${index + 1}: ${file.summary}
Knowledge Areas: ${file.knowledge.join(", ")}
`).join("\n")}
` : ""}

<knowledge_generation_requirements>
Generate 15-20 specific knowledge areas that include:

1. **Technical Expertise** (4-5 areas)
   - Specific tools, technologies, and platforms they use
   - Technical methodologies and frameworks they apply
   - Industry-specific technical knowledge and best practices

2. **Industry Knowledge** (3-4 areas)
   - Domain-specific insights and market understanding
   - Industry trends, regulations, and standards
   - Competitive landscape and market dynamics

3. **Professional Skills** (3-4 areas)
   - Leadership and management competencies
   - Communication and stakeholder management
   - Project management and operational excellence

4. **Thought Leadership** (2-3 areas)
   - Unique frameworks or methodologies they've developed
   - Original perspectives and innovative approaches
   - Areas where they provide strategic guidance and thought leadership

5. **Cross-functional Knowledge** (2-3 areas)
   - Adjacent domains that complement their core expertise
   - Interdisciplinary knowledge that enhances their value
   - Emerging areas where they're building expertise

6. **Business Acumen** (1-2 areas)
   - Strategic thinking and business development
   - Financial understanding and commercial awareness
   - Market positioning and competitive strategy
</knowledge_generation_requirements>

<quality_standards>
Each knowledge area should be:
- **Specific**: Concrete enough to generate authoritative content
- **Actionable**: Practical knowledge that can be applied in real scenarios  
- **Authoritative**: Areas where they can speak with genuine expertise
- **Professional**: Relevant to their industry and career trajectory
- **Differentiated**: Unique combination of skills that sets them apart
- **Current**: Reflects modern practices and contemporary knowledge
</quality_standards>

Generate knowledge areas that position ${promptData.name} as a credible professional with deep expertise in their field, capable of providing valuable insights and thought leadership.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 3000,
    zodSchema: knowledgeResponseSchema,
  })
  if (!response || response.length === 0) {
    logger.info("[Generate Knowledge] Failed to generate knowledge")
    return []
  }
  return response
}