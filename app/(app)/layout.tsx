import Sidebar from "@/components/sidebar";
import { getSession } from "@/lib/session";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  const user = session?.user
    ? { email: session.user.email, name: session.user.name || session.user.email }
    : null;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar user={user} />
      <main className="min-w-0 flex-1 overflow-x-hidden p-4 pb-24 sm:p-6 md:pb-6 print:p-0">
        {children}
      </main>
    </div>
  );
}
