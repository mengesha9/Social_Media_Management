import { NextResponse } from "next/server";
import { getAllUsersAndContacts } from "@/fetches/admin/getAllUsers";
import checkIsAdmin from "@/fetches/checkIsAdmin";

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

    // Fetch all users and contacts
    const result = await getAllUsersAndContacts();

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Error in admin users-and-contacts API route:", error);
    return NextResponse.json(
      { success: false, data: null, error: "Internal server error" },
      { status: 500 }
    );
  }
}