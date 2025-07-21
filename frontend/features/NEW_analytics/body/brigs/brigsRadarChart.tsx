import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts"
import { RadarDataPoint } from "@/hooks/use-brigs-data"

export default function BrigsRadarChart({ data }: { data: RadarDataPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <RadarChart data={data} margin={{ top: 10, right: 80, bottom: 10, left: 80 }}>
        <PolarGrid />
        <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 16 }} className="text-sm" />
        <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} className="text-xs" />
        <Radar name="MBTI Scores" dataKey="score" stroke="#8884d8" fill="#8884d8" fillOpacity={0.3} strokeWidth={2} />
      </RadarChart>
    </ResponsiveContainer>
  )
}