"use client"

import FeedSearchCard, {
  feedItem,
} from "@/features/analytics/cards/feed-search"
import RadarChartCard, {
  PersonalityProfile,
} from "@/features/analytics/cards/radar-chart"

const followers: feedItem[] = [
  {
    username: "johndoe_climbs",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "John Doe",
    bio: "Software engineer by day, rock climber by weekend. Always looking for the next adventure! 🧗‍♂️",
    location: "Austin, TX",
    website: "https://johndoe.dev",
    followers: 1247,
    following: 389,
    posts: 156,
  },
  {
    username: "janesmith_yoga",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Jane Smith",
    bio: "Marketing strategist & yoga instructor. Spreading good vibes one pose at a time ✨🧘‍♀️",
    location: "Portland, OR",
    website: "https://janesmith.yoga",
    followers: 892,
    following: 445,
    posts: 203,
  },
  {
    username: "alexchen_dev",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Alex Chen",
    bio: "Full-stack developer obsessed with AI and machine learning. Building the future, one line of code at a time 🤖",
    location: "Seattle, WA",
    website: "https://alexchen.dev",
    followers: 2156,
    following: 234,
    posts: 89,
  },
  {
    username: "maria_coffee",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Maria Rodriguez",
    bio: "Barista & coffee roaster. Life's too short for bad coffee ☕ Third-wave coffee enthusiast",
    location: "Denver, CO",
    website: "https://mariacoffee.com",
    followers: 567,
    following: 678,
    posts: 312,
  },
  {
    username: "chef_marcus",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Chef Marcus",
    bio: "Culinary artist specializing in farm-to-table cuisine. James Beard Award nominee 👨‍🍳🌱",
    location: "Nashville, TN",
    website: "https://chefmarcus.com",
    followers: 3421,
    following: 156,
    posts: 278,
  },
  {
    username: "sarah_wanders",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Sarah Williams",
    bio: "Digital nomad & travel photographer. 47 countries and counting! Currently exploring hidden gems 📸✈️",
    location: "Miami, FL",
    website: "https://sarahwanders.com",
    followers: 4567,
    following: 892,
    posts: 1234,
  },
  {
    username: "mike_sportsanalyst",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Mike Thompson",
    bio: "Former college athlete turned sports analyst. Breaking down the game one play at a time 🏈📊",
    location: "Chicago, IL",
    website: "https://mikesports.com",
    followers: 1876,
    following: 234,
    posts: 445,
  },
  {
    username: "emmadavis_photo",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Emma Davis",
    bio: "Wedding & portrait photographer capturing life's precious moments. Available for bookings! 📷💕",
    location: "Charleston, SC",
    website: "https://emmadavisphotography.com",
    followers: 2890,
    following: 567,
    posts: 678,
  },
]

const followings: feedItem[] = [
  {
    username: "lisapark_design",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Lisa Park",
    bio: "UX/UI designer creating beautiful digital experiences. Minimalist at heart, maximalist in creativity 🎨",
    location: "San Francisco, CA",
    website: "https://lisapark.design",
    followers: 5432,
    following: 123,
    posts: 234,
  },
  {
    username: "ryan_fitness",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Ryan Martinez",
    bio: "Certified personal trainer & nutrition coach. Helping you become the strongest version of yourself 💪",
    location: "Phoenix, AZ",
    website: "https://ryanfitness.com",
    followers: 3210,
    following: 456,
    posts: 567,
  },
  {
    username: "bella_reads",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Isabella Johnson",
    bio: "Librarian & book reviewer. Currently reading 3 books simultaneously. Fantasy & sci-fi enthusiast 📚🐉",
    location: "Boston, MA",
    website: "https://bellareads.com",
    followers: 1456,
    following: 789,
    posts: 892,
  },
  {
    username: "jordan_beats",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Jordan Lee",
    bio: "Music producer & sound engineer. Creating beats that move souls. Grammy-nominated artist 🎵🎧",
    location: "Atlanta, GA",
    website: "https://jordanbeats.com",
    followers: 7890,
    following: 234,
    posts: 345,
  },
  {
    username: "davidkim_ventures",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "David Kim",
    bio: "Serial entrepreneur building the next big thing in fintech. Failed fast, learned faster 🚀💡",
    location: "New York, NY",
    website: "https://davidkim.ventures",
    followers: 12456,
    following: 678,
    posts: 123,
  },
  {
    username: "amanda_wildphoto",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Amanda Green",
    bio: "Wildlife photographer & conservationist. Documenting Earth's beauty before it's too late 🌍📸",
    location: "Anchorage, AK",
    website: "https://amandagreen.photography",
    followers: 6789,
    following: 345,
    posts: 1567,
  },
  {
    username: "priya_namaste",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Priya Patel",
    bio: "500-hour certified yoga teacher spreading mindfulness & inner peace. Namaste 🙏✨",
    location: "Boulder, CO",
    website: "https://priyayoga.com",
    followers: 2345,
    following: 567,
    posts: 789,
  },
  {
    username: "dr_rachelwhite",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
    name: "Dr. Rachel White",
    bio: "PhD in Data Science turning complex data into actionable insights. Machine learning researcher 🔬📊",
    location: "Raleigh, NC",
    website: "https://rachelwhite.ai",
    followers: 4321,
    following: 234,
    posts: 156,
  },
]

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

export default function Page() {
  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {/* Feed Search Cards - Stack on mobile, side by side on tablet, 1 column each on desktop */}
          <div className="h-[400px] sm:h-[450px] lg:h-[500px]">
            <FeedSearchCard
              title="Followers"
              placeholder="Search followers"
              users={followers}
            />
          </div>
          <div className="h-[400px] sm:h-[450px] lg:h-[500px]">
            <FeedSearchCard
              title="Following"
              placeholder="Search following"
              users={followings}
            />
          </div>
          {/* Radar Chart - Full width on mobile/tablet, spans 2 columns on desktop */}
          <div className="h-[400px] sm:col-span-2 sm:h-[450px] lg:h-[500px]">
            <RadarChartCard
              title="Domain Radar Chart"
              enfpProfile={enfpProfile}
              istjProfile={istjProfile}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
