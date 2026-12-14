import { redirect } from "next/navigation";

// The dashboard repeated Home with empty tables; its task summary now lives on
// the landing page, so this route only exists for old bookmarks.
export default function DashboardPage() {
  redirect("/");
}
