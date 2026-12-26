// The first script of the page. The open sea is a game of its own, with its own screen, and needs nothing of the land.
import { isSea } from "./sea/link.ts";

if (isSea(location.search)) void import("./sea/main.tsx");
else void import("./main.tsx");
