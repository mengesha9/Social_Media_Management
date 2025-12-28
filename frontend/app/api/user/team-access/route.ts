import { getUserInfo } from "@/fetches/user/getUserInfo"
import { canManageTeam } from "@/utils/checkTeamAccess"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const { data: user, error } = await getUserInfo({ withAgencyRole: true })

    if (error || !user) {
      return NextResponse.json({ canManageTeam: false }, { status: 200 })
    }

    const hasAccess = await canManageTeam(user)

    return NextResponse.json({ canManageTeam: hasAccess })
  } catch (error) {
    return NextResponse.json({ canManageTeam: false }, { status: 200 })
  }
}
