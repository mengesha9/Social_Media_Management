import { NextResponse } from "next/server";

const API_BASE_URL = process.env.EXPRESS_API_URL || "http://localhost:8081";

export async function GET() {
  try {
    // Use the consolidated endpoint from express-api
    const response = await fetch(`${API_BASE_URL}/crm/meeting-assignments/all`, {
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": process.env.EXPRESS_SECRET!,
      },
    });

    if (!response.ok) {
      throw new Error(`Express API responded with status: ${response.status}`);
    }

    const data = await response.json();
    
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching all assignments:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch assignments" },
      { status: 500 }
    );
  }
}