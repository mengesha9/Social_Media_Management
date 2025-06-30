import { LightBulbIcon } from "@heroicons/react/24/outline"
import { ChartBarIcon, ChartLineIcon, ShoppingBagIcon } from "lucide-react"

export const researchGoalsCheckboxItems = [
  {
    value: "brand awareness",
    label: "Brand Awareness",
    icon: <LightBulbIcon className="size-4" />,
    description:
      "Increase brand awareness and recognition for your business or product.",
  },
  {
    value: "sales",
    label: "Sales",
    icon: <ShoppingBagIcon className="size-4" />,
    description: "Drive more purchases and boost revenue of your product or service.",
  },
  {
    value: "funnel",
    label: "Funnel Users",
    icon: <ChartLineIcon className="size-4" />,
    description:
      "Drive users to your website, or through your sales/growth funnel.",
  },
  {
    value: "account growth",
    label: "Account Growth",
    icon: <ChartBarIcon className="size-4" />,
    description:
      "Grow your social media presence, account's followers, and engagement.",
  },
]

export default researchGoalsCheckboxItems
