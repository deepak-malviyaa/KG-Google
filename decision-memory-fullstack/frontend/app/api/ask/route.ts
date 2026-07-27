import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendUrl = process.env.BACKEND_API_URL;

export async function POST(request: Request) {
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
    const requestBody = await request.json();

    const response = await fetch(
      `${backendUrl}/api/ask`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        cache: "no-store",
      }
    );

    const data = await response.json();

    return NextResponse.json(data, {
      status: response.status,
    });
  } catch (error) {
    console.error("Agent proxy error:", error);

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