import { useAuthContext } from "@/components/shared/auth-provider";

export function useAuth() {
  return useAuthContext();
}
