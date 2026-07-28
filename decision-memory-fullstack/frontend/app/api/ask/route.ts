import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendUrl =
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://localhost:8000";

export async function POST(request: Request) {
  try {
    const requestBody = await request.json();

    const response = await fetch(
      `${backendUrl.replace(/\/$/, "")}/api/ask`,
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