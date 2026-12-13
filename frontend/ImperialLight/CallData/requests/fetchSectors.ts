// Requests the list of sectors from the API.
import type { Sector } from "../../../../backend/Shared/types/domain/SectorTypes.ts";
import getJson from "../helpers/getJson.ts";

export default async function fetchSectors(signal?: AbortSignal): Promise<Sector[]> {
  const body = await getJson("/api/sectors", {}, signal);
  if (!Array.isArray(body) || !body.every((item) => typeof item === "string")) {
    throw new Error("The sectors response is not a list of text values");
  }
  return body as Sector[];
}
