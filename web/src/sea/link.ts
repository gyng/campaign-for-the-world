/** The campaign on the open sea, as it is written in an address. */
export const SEA_KEY = "pedestal";
export const isSea = (search: string) => new URLSearchParams(search).get("campaign") === SEA_KEY;
