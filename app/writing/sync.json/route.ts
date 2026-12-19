import { getFingerprint } from "@/lib/substack";

// What the Worker's hourly check compares with Substack to decide whether the
// site needs a rebuild. See docs/writing.md.
export const dynamic = "force-static";

export async function GET() {
  return Response.json({ fingerprint: await getFingerprint(), syncedAt: new Date().toISOString() });
}
