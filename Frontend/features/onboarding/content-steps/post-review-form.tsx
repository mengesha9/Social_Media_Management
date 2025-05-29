import RadarChartCard, {
  PersonalityProfile,
} from "@/features/analytics/cards/radar-chart"

// ENFP profile data
const enfpProfile: PersonalityProfile = {
  name: "ENFP",
  data: [
    { domain: "Social (E)", score: 85, fullMark: 100 },
    { domain: "Cognitive (N)", score: 90, fullMark: 100 },
    { domain: "Emotional (F)", score: 80, fullMark: 100 },
    { domain: "Flexibility (P)", score: 75, fullMark: 100 },
  ],
  color: "#8b5cf6", // Purple color for ENFP
}

// ISTJ profile data for comparison
const istjProfile: PersonalityProfile = {
  name: "ISTJ",
  data: [
    { domain: "Social (E)", score: 25, fullMark: 100 },
    { domain: "Cognitive (N)", score: 30, fullMark: 100 },
    { domain: "Emotional (F)", score: 35, fullMark: 100 },
    { domain: "Flexibility (P)", score: 20, fullMark: 100 },
  ],
  color: "#3b82f6", // Blue color for ISTJ
}

export function PostReviewForm() {
  return (
    <div className="h-96 w-full">
      <RadarChartCard
        title="Domain Radar Chart"
        enfpProfile={enfpProfile}
        istjProfile={istjProfile}
      />
    </div>
  )
}
