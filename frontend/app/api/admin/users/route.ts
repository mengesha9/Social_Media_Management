import { NextResponse } from "next/server";
import { getAllUsers } from "@/fetches/admin/getAllUsers";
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

    // Fetch all users
    const result = await getAllUsers();

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Error in admin users API route:", error);
    logger.error('[GET /api/admin/crm/stats] API route error', { error });
    return NextResponse.json(
      { success: false, data: null, error: "Internal server error" },
      { status: 500 }
    );
  }
}