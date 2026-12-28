import type { TEAM_QUERY_RESULT } from "../../sanity.types";
import type { Teammate } from "../data/team";
import { urlFor } from "./image";

const AVATAR_WIDTH = 360; // about 2x the largest it's drawn

// Stand-in copy for people whose details aren't filled in yet.
const PLACEHOLDER = {
  bio: Array(23).fill("lorem ipsum").join(" "),
  likes: ["lorem ipsum dolor", "sit amet around sf/nyc"],
};

// The Studio's team, ready for the about page (components/Team.tsx).
export function toTeam(result: TEAM_QUERY_RESULT): Teammate[] {
  return (result ?? []).map(({ _key, name, avatar, roles, bio, likes, tint, pastel, photo }) => ({
    id: _key,
    name: name ?? "",
    roles: roles ?? [],
    avatar: avatar?.asset ? urlFor(avatar).width(AVATAR_WIDTH).fit("max").auto("format").url() : undefined,
    photo: photo ? { src: `/assets/team/${photo}.webp`, shape: `/assets/team/shapes/${photo}.webp` } : undefined,
    tint: tint ?? "#52c1fb",
    pastel: pastel ?? "#e8e8e8",
    bio: bio || PLACEHOLDER.bio,
    likes: likes?.length ? likes : PLACEHOLDER.likes,
  }));
}
