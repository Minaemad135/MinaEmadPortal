import useStore from "./useStore.js";
import { authStore, snapshot } from "../lib/auth.js";

export default function useAuth() {
  useStore(authStore);
  return snapshot();
}
