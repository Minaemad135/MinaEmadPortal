import { useEffect, useState } from "react";
import { snapshot, subscribe } from "../lib/auth.js";

export default function useAuth() {
  const [state, setState] = useState(snapshot);

  useEffect(() => subscribe(() => setState(snapshot())), []);

  return state;
}
