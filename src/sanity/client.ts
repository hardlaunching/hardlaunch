import {createClient} from "next-sanity";

export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID!;
export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET!;

// Pinned on purpose: bumping this is a deliberate upgrade, never a surprise.
export const apiVersion = "2026-12-18";

export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: true,
});
