import { NextResponse } from "next/server";
import { getCRMStats } from "@/fetches/crm/getCRMStats";
import checkIsAdmin from "@/fetches/checkIsAdmin";
import logger from "@squib/logger";

export async function GET() {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      return NextResponse.json(
        { data: null, error: "Unauthorized - Admin access required" },
        { status: 403 }
      );
    }

    // Fetch CRM stats
    const result = await getCRMStats();

    return NextResponse.json(result);
  } catch (error) {
    logger.error('[GET /api/admin/crm/stats] API route error', { error });
    return NextResponse.json(
      { data: null, error: "Internal server error" },
      { status: 500 }
    );
  }
} 