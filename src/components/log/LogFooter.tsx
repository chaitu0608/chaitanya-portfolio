import { useEffect, useState } from "react";
const time = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
});
const { REVISION, BUILD_DATE, PUBLISHED } = import.meta.env;
export function LogFooter() {
  const [clock, setClock] = useState(() => time.format(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setClock(time.format(new Date())), 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <footer>
      <span>© 2026 Chaitanya Dhamdhere</span>
      <span>Mumbai · {clock} IST</span>
      <a
        href={
          "https://github.com/chaitu0608/chaitanya-portfolio" +
          (PUBLISHED ? "/commit/" + REVISION : "")
        }
      >
        Build {BUILD_DATE} · {REVISION.slice(0, 7)}
      </a>
      <a href="#main">Back to top ↑</a>
    </footer>
  );
}
