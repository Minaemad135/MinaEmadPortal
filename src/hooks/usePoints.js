import useStore from "./useStore.js";
import { pointsStore } from "../lib/points.js";

export default function usePoints() {
  return useStore(pointsStore);
}
