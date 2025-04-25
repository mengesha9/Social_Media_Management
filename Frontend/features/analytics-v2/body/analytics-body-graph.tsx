import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TimeFilter } from '../analytics-page';

interface AnalyticsBodyGraphProps {
  filter: TimeFilter;
  customData?: Array<{
    date: string;
    posts: number;
  }>;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-2 border border-gray-200 shadow-sm rounded-md text-xs">
        <p className="font-medium text-gray-900">{label}</p>
        <p className="text-brand-500 font-medium">
          {payload[0].value} posts
        </p>
      </div>
    );
  }

  return null;
};

export default function AnalyticsBodyGraph({ filter = '7day', customData }: AnalyticsBodyGraphProps) {
  // Use customData if provided, otherwise generate mock data
  const data = useMemo(() => {
    if (customData && customData.length > 0) {
      return customData;
    }
    return generateChartData(filter);
  }, [filter, customData]);
  
  // Calculate bar size based on time filter
  // Smaller time ranges get wider bars
  const barSize = filter === '7day' ? 30 : filter === '14day' ? 20 : 12
  
  // Calculate left/right padding for bars
  const padding = filter === '7day' ? 20 : filter === '14day' ? 12 : 6
  
  return (
    <div className="col-span-12 h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{
            top: 10,
            right: 10,
            left: 5,
            bottom: 20,
          }}
          barSize={barSize}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
          <XAxis 
            dataKey="date" 
            scale="point" 
            padding={{ left: padding, right: padding }}
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: '#e0e0e0' }}
          />
          <YAxis 
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11 }}
            tickFormatter={(value) => value.toString()}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar 
            dataKey="posts" 
            fill="#6366f1" 
            radius={[4, 4, 0, 0] as any}
            background={{ fill: '#f5f5f5', radius: [4, 4, 0, 0] as any }} 
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function generateChartData(filter: TimeFilter) {
  const data = []
  const today = new Date()
  
  // Determine exact number of days to show based on filter
  const daysToShow = 
    filter === '7day' ? 7 : 
    filter === '14day' ? 14 : 30
  
  // Generate data for each day - exactly the number specified by the filter
  for (let i = daysToShow - 1; i >= 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    
    // Format date as MM/DD
    const dateStr = `${date.getMonth() + 1}/${date.getDate()}`
    
    // Generate random post counts with some patterns
    // More recent days have slightly higher counts on average with some randomness
    const dayOfWeek = date.getDay()
    const isWeekday = dayOfWeek > 0 && dayOfWeek < 6
    
    // Base value has a slight upward trend for more recent days
    // Weekdays have higher base counts than weekends
    const baseValue = Math.round(10 + (isWeekday ? 8 : 4) + (daysToShow - i) / daysToShow * 15)
    
    // Add random variance but keep it sensible
    const variance = Math.floor(Math.random() * 12) - 4
    
    data.push({
      date: dateStr,
      posts: Math.max(0, baseValue + variance)
    })
  }
  
  return data
}
