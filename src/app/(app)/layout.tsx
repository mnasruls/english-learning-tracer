import Link from "next/link";
import { Nav } from "@/components/nav";
import { requireUser } from "@/lib/auth/current-user";
import { logoutAction } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 sm:pb-12">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
        <Link href="/" className="text-lg font-bold">
          English Tracker
        </Link>
        <Nav />
        <form action={logoutAction} className="ml-auto flex items-center gap-3 text-sm">
          <Link href="/settings" className="flex min-h-10 items-center font-bold text-accent" aria-label={`Settings for ${user.username}`}>
            {user.username}
          </Link>
          <button className="min-h-10 font-bold text-accent">Log out</button>
        </form>
      </header>
      <main className="grid gap-6">{children}</main>
    </div>
  );
}
