import {defineLive} from "next-sanity/live";
import {client} from "./client";

// No serverToken yet, so this serves published content and keeps it live.
// Add SANITY_API_READ_TOKEN (unprefixed, server-only) to render drafts and to
// turn on the Presentation tool. browserToken stays false: a browser token is
// handed to everyone who opens a preview link.
export const {sanityFetch, SanityLive} = defineLive({
  client,
  serverToken: process.env.SANITY_API_READ_TOKEN,
  browserToken: false,
});
