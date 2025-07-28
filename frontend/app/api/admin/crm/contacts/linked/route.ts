import { NextRequest, NextResponse } from "next/server";
import checkIsAdmin from "@/fetches/checkIsAdmin";

export async function GET(request: NextRequest) {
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
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type');
    const id = searchParams.get('id');

    if (!type || !id) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Both 'type' and 'id' query parameters are required" 
        },
        { status: 400 }
      );
    }

    if (!['crm', 'user', 'inbound'].includes(type)) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Invalid contact type. Must be 'crm', 'user', or 'inbound'" 
        },
        { status: 400 }
      );
    }

    // Forward the request to the express-api
    const expressApiUrl = process.env.EXPRESS_API_URL || 'http://localhost:8081';
    const apiResponse = await fetch(`${expressApiUrl}/crm/contacts/${type}/${id}/linked`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      return NextResponse.json(data, { status: apiResponse.status });
    }

    return NextResponse.json(data);

  } catch (error) {
    console.error('Unified contact view API error:', error);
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