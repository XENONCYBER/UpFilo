import { NextRequest, NextResponse } from 'next/server';

// Downloads are served by the stream route; keep this URL working.
export function GET(request: NextRequest) {
  const segment = request.nextUrl.pathname.replace(/\/+$/, '').split('/').pop();
  return NextResponse.redirect(new URL(`/api/stream/${segment}?download=1`, request.url), 307);
}
