import { NextRequest } from "next/server"
import { publicConfig } from "@/lib/config"
import { forwardToQf } from "@/lib/qf-proxy"

async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  const search = request.nextUrl.search
  const timezone = request.headers.get("x-timezone")
  return forwardToQf(
    request,
    `${publicConfig.QF_API_URL}/auth/v1/${path.join("/")}${search}`,
    timezone ? { "x-timezone": timezone } : {},
  )
}

export const GET = handler
export const POST = handler
export const PUT = handler
export const DELETE = handler
export const PATCH = handler
