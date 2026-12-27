import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { SettingsForm } from "@/components/settings-form";
import { requireUser } from "@/lib/auth/current-user";
import { THEME_COOKIE, toTheme } from "@/lib/theme";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const theme = toTheme((await cookies()).get(THEME_COOKIE)?.value);
  const timezones = [...new Set([user.timezone, ...Intl.supportedValuesOf("timeZone")])].sort();
  return (
    <>
      <h1>Settings</h1>
      <SettingsForm
        dailyGoal={user.dailyGoal}
        timezone={user.timezone}
        timezones={timezones}
        shareProgress={user.shareProgress}
        theme={theme}
      />
      <section className="card grid justify-items-start gap-3">
        <h2>Your data</h2>
        <p>Download everything the app has saved about you, as one JSON file.</p>
        <a href="/api/export" className="btn-quiet" download>
          Download my data
        </a>
      </section>
      <section className="card grid justify-items-start gap-3">
        <h2>Level</h2>
        <Link href="/placement" className="link">
          Take the placement test again
        </Link>
      </section>
    </>
  );
}
