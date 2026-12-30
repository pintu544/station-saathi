export function GET() {
  return Response.json({ configured: Boolean(process.env.SARVAM_API_KEY?.trim()) },
    { headers: { 'Cache-Control': 'no-store' } })
}
