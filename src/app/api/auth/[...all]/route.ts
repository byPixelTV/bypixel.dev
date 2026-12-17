import { getAuth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return toNextJsHandler(getAuth(request.headers)).GET(request);
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth(request.headers)).POST(request);
}
