import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendUrl = process.env.BACKEND_API_URL;

export async function GET() {
  if (!backendUrl) {
    return NextResponse.json(
      {
        error: "BACKEND_API_URL is not configured",
      },
      {
        status: 500,
      }
    );
  }

  try {
    const response = await fetch(
      `${backendUrl}/api/decisions/D001/context`,
      {
        cache: "no-store",
      }
    );

    const data = await response.json();

    return NextResponse.json(data, {
      status: response.status,
    });
  } catch (error) {
    console.error("Context proxy error:", error);

    return NextResponse.json(
      {
        error: "Unable to reach the backend service",
      },
      {
        status: 502,
      }
    );
  }
}