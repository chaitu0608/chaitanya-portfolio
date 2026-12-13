import { SiteLogo } from "@/components/log/SiteLogo";
export default function NotFound() {
  return (
    <main className="lost">
      <SiteLogo />
      <h1>Signal lost</h1>
      <a className="btn primary" href="/">
        Back home
      </a>
    </main>
  );
}
