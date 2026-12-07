import { useEffect, useState } from "react";
import { snapshot, subscribe } from "../lib/points.js";

export default function usePoints() {
  const [state, setState] = useState(snapshot);

  useEffect(() => subscribe(() => setState(snapshot())), []);

  return state;
}
