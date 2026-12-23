import { z } from "zod";

// process.env.X は、ブラウザ側に埋め込むため1つずつ書く必要がある
export const env = z.object({ url: z.url(), publishableKey: z.string().min(1) }).parse({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
