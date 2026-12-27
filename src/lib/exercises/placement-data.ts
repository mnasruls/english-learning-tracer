import data from "../../../content/placement.json";
import { placementSchema } from "./types";

export const placementBands = placementSchema.parse(data);
