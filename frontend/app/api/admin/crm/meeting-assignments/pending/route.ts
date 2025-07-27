import { NextResponse } from "next/server";

const API_BASE_URL = process.env.EXPRESS_API_URL || "http://localhost:8081";

export async function GET() {
  try {
    console.log("Fetching pending assignments via route.ts in /crm/meeting-assignments/pending");
    const response = await fetch(
      `${API_BASE_URL}/crm/meeting-assignments/pending`,
      {
        headers: {
          "Content-Type": "application/json",
          "X-Express-Secret": process.env.EXPRESS_SECRET!,
        },
      }
    );

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching pending assignments:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch pending assignments" },
      { status: 500 }
    );
  }
}