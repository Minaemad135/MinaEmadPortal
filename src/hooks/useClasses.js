import { useEffect, useState } from "react";
import { snapshot, subscribe } from "../lib/classes.js";

export default function useClasses() {
  const [state, setState] = useState(snapshot);

  useEffect(() => subscribe(() => setState(snapshot())), []);

  return state;
}
