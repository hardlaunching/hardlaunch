import type { NextConfig } from "next";
import { withDialKit } from "dialkit/next";

const nextConfig: NextConfig = {};

// withDialKit: lets the DialKit panel's Save write tuned values back to source.
// It only does anything in development.
export default withDialKit(nextConfig);
