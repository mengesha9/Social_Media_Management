import { redirect } from "next/navigation"

export default async function OverviewPage() {
  return redirect("/docs/get-started")
}
