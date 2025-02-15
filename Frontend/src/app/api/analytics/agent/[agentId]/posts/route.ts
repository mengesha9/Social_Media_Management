import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/firebase-admin";

export async function GET(
  request: NextRequest,
  { params }: { params: { agentId: string } }
) {
  try {
    // Get the agentId from the URL parameters
    const { agentId } = params;

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    // Get user ID from header
    const userId = request.headers.get("X-User-ID");

    // Validate required parameters
    if (!startDate || !endDate || !userId) {
      return NextResponse.json(
        {
          error:
            "Missing required parameters. Please provide startDate, endDate, and X-User-ID header",
        },
        { status: 400 }
      );
    }

    // Reference to the actions collection
    const actionsRef = adminDb
      .collection("agent")
      .doc(userId)
      .collection("agents")
      .doc(agentId)
      .collection("actions");

    // Create date objects for comparison
    const startDateTime = new Date(startDate);
    const endDateTime = new Date(endDate);

    // Perform aggregate queries for both pending and posted states
    const [pendingSnapshot, postedSnapshot] = await Promise.all([
      actionsRef
        .where("type", "==", "post")
        .where("status", "==", "pending")
        .where("createdAt", ">=", startDateTime)
        .where("createdAt", "<=", endDateTime)
        .count()
        .get(),
      actionsRef
        .where("type", "==", "post")
        .where("status", "==", "posted")
        .where("createdAt", ">=", startDateTime)
        .where("createdAt", "<=", endDateTime)
        .count()
        .get(),
    ]);

    // Return the aggregated results
    return NextResponse.json({
      pending: pendingSnapshot.data().count,
      posted: postedSnapshot.data().count,
    });
  } catch (error) {
    console.error("Error in analytics route:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
