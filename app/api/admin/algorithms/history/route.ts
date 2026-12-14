/**
 * Temporary safe API placeholder.
 * The original endpoint implementation was not present in the supplied ZIP.
 * Replace this handler with the intended Supabase-backed implementation
 * before relying on this endpoint in production.
 */
function unavailable() {
  return Response.json(
    {
      error: 'This API endpoint has not been restored yet.',
      code: 'ENDPOINT_NOT_IMPLEMENTED',
    },
    { status: 501 }
  )
}

export async function GET() {
  return unavailable()
}

export async function POST() {
  return unavailable()
}

export async function PUT() {
  return unavailable()
}

export async function PATCH() {
  return unavailable()
}

export async function DELETE() {
  return unavailable()
}
