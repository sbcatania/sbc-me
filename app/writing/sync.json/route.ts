import { getWritingSnapshot } from "@/lib/substack";

export const dynamic = "force-static";

export async function GET() {
  const { fingerprint, syncedAt, source } = await getWritingSnapshot();
  return Response.json({ fingerprint, syncedAt, source, builtAt: new Date().toISOString() });
}
