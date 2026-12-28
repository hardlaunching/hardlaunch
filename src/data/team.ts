// The about page's team (components/Team.tsx). The people are in Sanity (About
// page, in the Studio); their photos and the roles' colors are here in the code.

// Each role's color, for its label under a photo and its pill on the folder. The
// Studio offers the same names (schemaTypes/aboutPage.ts there).
const ROLES: Record<string, string> = {
  Founder: "#00aeff",
  "Chief of Staff": "#5b6cff",
  Growth: "#ff9331",
  Design: "#f5128c",
  Video: "#ff5636",
  Marketing: "#00c45a",
  Events: "#9a14f5",
};

export const roleColor = (role: string) => ROLES[role] ?? "#808080";

export type Teammate = {
  id: string;
  name: string;
  roles: string[];
  avatar?: string;
  // Their photo, and their silhouette in it: public/assets/team/<name>.webp (from
  // src/assets/team_irl) and shapes/<name>.webp beside it.
  photo?: { src: string; shape: string };
  // Until they're chosen, their photo is printed in dots of this color on
  // pale paper, cut out along their silhouette.
  // They're kept close in strength and lightness, so none stands out from the rest.
  tint: string;
  // Behind their avatar on the folder. Light blue is the founder's alone.
  pastel: string;
  bio: string;
  likes: string[]; // there's room for two
};
