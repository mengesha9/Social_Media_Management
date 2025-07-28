import { NextRequest, NextResponse } from "next/server";
import checkIsAdmin from "@/fetches/checkIsAdmin";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ linkId: string }> }
) {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Unauthorized - Admin access required"
        },
        { status: 403 }
      );
    }

    const { linkId } = await params;
    const body = await request.json();

    // Forward the request to the express-api
    const expressApiUrl = process.env.EXPRESS_API_URL || 'http://localhost:8081';
    const apiResponse = await fetch(`${expressApiUrl}/crm/contacts/link/${linkId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      return NextResponse.json(data, { status: apiResponse.status });
    }

    return NextResponse.json(data);

  } catch (error) {
    console.error('Contact unlinking API error:', error);
    return NextResponse.json(
      { 
        success: false, 
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}