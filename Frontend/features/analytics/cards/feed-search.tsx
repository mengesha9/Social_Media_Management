"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/utils/ui/utils"
import { AnimatePresence, motion } from "framer-motion"
import { GlobeIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"

/**
 * Represents a user/feed item with complete profile information
 */
export type feedItem = {
  /** Unique username identifier (without @ symbol) */
  username: string
  /** URL to the user's profile picture */
  profilePicture: string
  /** User's display name */
  name: string
  /** User's bio/description text */
  bio: string
  /** User's location (city, state/country) */
  location: string
  /** User's website URL */
  website: string
  /** Number of followers the user has */
  followers: number
  /** Number of users this user is following */
  following: number
  /** Number of posts the user has made */
  posts: number
}

/**
 * Props for the FeedSearchCard component
 */
interface FeedSearchCardProps {
  /** The title displayed in the card header */
  title: string
  /** Placeholder text for the search input (optional) */
  placeholder?: string
  /** Array of user data to display and search through */
  users: feedItem[]
}

/**
 * FeedSearchCard - A responsive, animated card component for displaying and searching through user feeds
 *
 * This component provides a comprehensive interface for browsing user profiles with the following features:
 * - **Dual View Modes**: List view for browsing users, profile view for detailed user information
 * - **Real-time Search**: Filter users by username with instant results
 * - **Smooth Animations**: Framer Motion powered transitions between states and user interactions
 * - **Responsive Design**: Adapts layout and sizing for mobile, tablet, and desktop screens
 * - **Interactive Elements**: Hover effects, tap animations, and smooth state transitions
 * - **Accessibility**: Screen reader support and keyboard navigation
 *
 * ## View Modes
 *
 * ### List Mode
 * - Displays all users in a scrollable list
 * - Optional search functionality with toggle button
 * - Each user item shows avatar and username
 * - Staggered animations for smooth list rendering
 * - Click any user to switch to profile view
 *
 * ### Profile Mode
 * - Detailed view of selected user
 * - Shows avatar, name, username, bio, location, website
 * - Displays follower/following/post counts
 * - Animated entrance with staggered content reveal
 * - Back button to return to list view
 *
 * @component
 * @param props - The component props
 * @param props.title - The title displayed in the card header
 * @param props.placeholder - Placeholder text for search input (defaults to "Search")
 * @param props.users - Array of user data to display
 *
 * @returns The rendered feed search card component
 *
 * @example
 * ```tsx
 * const users: feedItem[] = [
 *   {
 *     username: "johndoe_climbs",
 *     profilePicture: "https://example.com/avatar.jpg",
 *     name: "John Doe",
 *     bio: "Software engineer by day, rock climber by weekend.",
 *     location: "Austin, TX",
 *     website: "https://johndoe.dev",
 *     followers: 1247,
 *     following: 389,
 *     posts: 156,
 *   },
 *   // ... more users
 * ]
 *
 * <FeedSearchCard
 *   title="Followers"
 *   placeholder="Search followers"
 *   users={users}
 * />
 * ```
 *
 * ## Animation Details
 *
 * ### Search Toggle Animation
 * - Height-based expansion/collapse with opacity fade
 * - 300ms duration with easeInOut easing
 * - Smooth overflow handling during transition
 *
 * ### Mode Transitions
 * - Horizontal slide animations (list: -20px, profile: +20px)
 * - 300ms duration with coordinated opacity changes
 * - Wait mode prevents animation conflicts
 *
 * ### User List Animations
 * - Staggered entrance with 50ms delays between items
 * - Hover scale (1.02x) and tap scale (0.98x) for feedback
 * - Avatar scale animation (1.1x) on hover
 *
 * ### Profile View Animations
 * - Sequential content reveal with increasing delays (0.1s - 0.5s)
 * - Avatar scale-in animation from 0.8x to 1x
 * - Vertical slide-in for text content (10px offset)
 *
 * ## Responsive Behavior
 *
 * ### Mobile (< 640px)
 * - Smaller padding and margins (p-3 vs p-4)
 * - Reduced font sizes (text-sm vs text-base)
 * - Smaller avatars (h-7 w-7 vs h-8 w-8)
 * - Compact button sizes (h-8 w-8 vs h-9 w-9)
 *
 * ### Desktop (≥ 640px)
 * - Larger spacing and typography
 * - Enhanced hover effects
 * - Larger interactive targets
 *
 * @remarks
 * - Uses Framer Motion for all animations and transitions
 * - Search is case-insensitive and matches username substrings
 * - Profile images are optimized with Next.js Image component
 * - External links open in new tabs with security attributes
 * - Numbers are formatted with locale-specific separators
 * - Component maintains internal state for search, mode, and selected user
 *
 * @see {@link https://www.framer.com/motion/} Framer Motion documentation
 * @see {@link https://nextjs.org/docs/api-reference/next/image} Next.js Image component
 * @see {@link https://lucide.dev/} Lucide React icons
 */
export default function FeedSearchCard({
  title,
  placeholder,
  users,
}: FeedSearchCardProps) {
  // State for search input visibility toggle
  const [showSearch, setShowSearch] = useState(true)

  // State for current search query
  const [search, setSearch] = useState("")

  // State for current view mode (list or profile)
  const [mode, setMode] = useState<"list" | "profile">("list")

  // State for currently selected user in profile view
  const [selectedUser, setSelectedUser] = useState<feedItem | null>(null)

  // Filter users based on search query (case-insensitive username matching)
  const filteredUsernames = users.filter((user) =>
    user.username.toLowerCase().includes(search.toLowerCase())
  )

  /**
   * Handles switching between list and profile view modes
   * Resets selected user when switching to list mode
   *
   * @param mode - The target view mode
   */
  const handleModeChange = (mode: "list" | "profile") => {
    setMode(mode)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-gray-200 bg-white">
      <div className="flex flex-shrink-0 items-center justify-between border-b border-gray-100 p-3 sm:p-4">
        <h4 className="text-base font-medium text-gray-900 sm:text-lg">
          {title}
        </h4>
        <AnimatePresence mode="wait">
          {mode === "list" && (
            <motion.div
              key="search-button"
              initial={{ opacity: 0, rotate: -90 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: 90 }}
              transition={{ duration: 0.2 }}
            >
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 shadow-none transition-colors hover:bg-gray-100 sm:h-9 sm:w-9"
                onClick={() => setShowSearch(!showSearch)}
              >
                <SearchIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <p className="sr-only">Search</p>
              </Button>
            </motion.div>
          )}
          {mode === "profile" && (
            <motion.div
              key="close-button"
              initial={{ opacity: 0, rotate: -90 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: 90 }}
              transition={{ duration: 0.2 }}
            >
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 shadow-none transition-colors hover:bg-gray-100 sm:h-9 sm:w-9"
                onClick={() => handleModeChange("list")}
              >
                <XIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <p className="sr-only">Close</p>
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {mode === "list" && (
            <motion.div
              key="list-mode"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="flex min-h-0 flex-1 flex-col"
            >
              <AnimatePresence>
                {showSearch && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="overflow-hidden border-b border-gray-100"
                  >
                    <div className="p-3 sm:p-4">
                      <Input
                        placeholder={placeholder || "Search"}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="h-9 text-sm transition-all focus:scale-[1.01] sm:h-10 sm:text-base"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3 sm:gap-3 sm:p-4">
                <AnimatePresence>
                  {filteredUsernames.map((user, index) => (
                    <motion.button
                      key={user.username}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{
                        duration: 0.2,
                        delay: index * 0.05,
                        ease: "easeOut",
                      }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className={cn(
                        "group flex flex-shrink-0 cursor-pointer items-center gap-2 rounded-md border border-gray-200 p-2 transition-all duration-200 hover:border-gray-300 hover:shadow-xs sm:gap-3 sm:p-2.5"
                      )}
                      onClick={() => {
                        setSelectedUser(user)
                        handleModeChange("profile")
                      }}
                    >
                      <div className="relative h-7 w-7 flex-shrink-0 overflow-hidden rounded-full border border-gray-200 shadow-xs transition-all duration-300 group-hover:scale-110 sm:h-8 sm:w-8">
                        <Image
                          src={user.profilePicture}
                          alt={user.username}
                          fill
                          className="rounded-full object-cover"
                          sizes="32px"
                        />
                      </div>
                      <p className="truncate text-sm text-gray-900 sm:text-base">
                        @{user.username}
                      </p>
                    </motion.button>
                  ))}
                </AnimatePresence>
                {filteredUsernames.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-1 items-center justify-center"
                  >
                    <p className="text-sm text-gray-500">No users found</p>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
          {mode === "profile" && selectedUser && (
            <motion.div
              key="profile-mode"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:gap-4 sm:p-4"
            >
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.1, duration: 0.3 }}
                className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-full border border-gray-200 shadow-sm sm:h-16 sm:w-16"
              >
                <Image
                  src={selectedUser.profilePicture}
                  alt={selectedUser.username}
                  fill
                  className="rounded-full object-cover"
                  sizes="64px"
                />
              </motion.div>
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2, duration: 0.3 }}
                className="flex flex-col"
              >
                <h4 className="text-lg font-medium text-gray-900 sm:text-xl">
                  {selectedUser.name}
                </h4>
                <p className="text-xs text-gray-500 sm:text-sm">
                  @{selectedUser.username}
                </p>
              </motion.div>
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.3 }}
                className="line-clamp-2"
              >
                <p className="text-sm text-gray-700 sm:text-base">
                  {selectedUser.bio}
                </p>
              </motion.div>
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.4, duration: 0.3 }}
                className="flex flex-col gap-2"
              >
                <div className="flex items-center gap-2">
                  <MapPinIcon className="h-3.5 w-3.5 flex-shrink-0 text-gray-500 sm:h-4 sm:w-4" />
                  <p className="text-sm text-gray-700 sm:text-base">
                    {selectedUser.location}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <GlobeIcon className="h-3.5 w-3.5 flex-shrink-0 text-gray-500 sm:h-4 sm:w-4" />
                  <Link
                    href={selectedUser.website}
                    className="truncate text-sm text-blue-600 hover:underline sm:text-base"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {selectedUser.website}
                  </Link>
                </div>
              </motion.div>
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5, duration: 0.3 }}
                className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3 sm:gap-4 sm:pt-4"
              >
                <div className="flex items-center gap-1">
                  <p className="text-sm font-medium text-gray-900 sm:text-base">
                    {selectedUser.following.toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-600 sm:text-base">
                    Following
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <p className="text-sm font-medium text-gray-900 sm:text-base">
                    {selectedUser.followers.toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-600 sm:text-base">
                    Followers
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <p className="text-sm font-medium text-gray-900 sm:text-base">
                    {selectedUser.posts.toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-600 sm:text-base">Posts</p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
