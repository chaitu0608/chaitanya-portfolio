import { useEffect, useRef, useState } from "react";

const mumbai = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
});

export function MumbaiClock() {
  const [time, setTime] = useState(() => mumbai.format());
  useEffect(() => {
    const timer = window.setInterval(() => setTime(mumbai.format()), 30000);
    return () => clearInterval(timer);
  }, []);
  return <time dateTime={time}>{time} IST</time>;
}
