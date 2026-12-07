import { useEffect, useState } from "react";
import { ready, snapshot, subscribe } from "../lib/classes.js";

export default function useClasses() {
  const [state, setState] = useState(snapshot);

  useEffect(() => {
    ready();
    return subscribe(() => setState(snapshot()));
  }, []);

  return state;
}
