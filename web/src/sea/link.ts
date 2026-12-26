import { BATTLES } from "../data/battles.ts";
const battles = BATTLES.map((b) => b.shelf.key);
export const battleIn = (search: string) =>
  battles.indexOf(new URLSearchParams(search).get("campaign") ?? "");
export const isSea = (search: string) => battleIn(search) >= 0;
