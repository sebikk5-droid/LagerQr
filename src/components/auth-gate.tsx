import { requirePageAccess } from "@/lib/require-page-access";

export async function AuthGate({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  await requirePageAccess(path);
  return children;
}
