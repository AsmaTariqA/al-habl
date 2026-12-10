import { NextRequest } from "next/server"
import { forwardToQf } from "@/lib/qf-proxy"

async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  const search = request.nextUrl.search
  return forwardToQf(request, `${process.env.NEXT_PUBLIC_QF_API_URL}/quran-reflect/v1/${path.join("/")}${search}`)
}

export const GET = handler
export const POST = handler
export const PUT = handler
export const DELETE = handler
export const PATCH = handler
