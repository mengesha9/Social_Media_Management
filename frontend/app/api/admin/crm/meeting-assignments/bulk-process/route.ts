import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = process.env.EXPRESS_API_URL || "http://localhost:8081";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
      
    const response = await fetch(
      `${API_BASE_URL}/crm/meeting-assignments/bulk-process`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Express-Secret": process.env.EXPRESS_SECRET!,
        },
        body: JSON.stringify(body),
      }
    );

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error bulk processing meetings:", error);
    return NextResponse.json(
      { success: false, error: "Failed to bulk process meetings" },
      { status: 500 }
    );
  }
}