import { redirect } from "next/navigation";

/** PIN login disabled while app is Private — Cursor sign-in is enough. */
export default function LoginPage() {
  redirect("/");
}
