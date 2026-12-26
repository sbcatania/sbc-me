import { getWritingSnapshot } from "@/lib/substack";

// Only the same public posts and public comments already rendered on the site.
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await getWritingSnapshot());
}
