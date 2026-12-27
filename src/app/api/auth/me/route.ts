import { NextResponse } from "next/server";
import { getSession, isAuthorizedBetaTester } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  return NextResponse.json({
    user: {
      ...session,
      isBetaTester: isAuthorizedBetaTester(session),
    },
  });
}
