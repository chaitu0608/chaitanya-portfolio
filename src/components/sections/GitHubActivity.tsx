import { headings } from "@/data/editorial";
import { useEffect, useRef, useState } from "react";
import { Reveal, Sketch } from "./Sketch";
import { useInView } from "motion/react";
import { contactInfo } from "@/data/portfolio";

type Day = { date: string; count: number; level: number };

type Repo = { created_at: string; fork: boolean; name: string };

export function GitHubActivity() {
  const ref = useRef<HTMLDivElement>(null);
  const nearby = useInView(ref, { once: true, margin: "400px" });
  const [repos, setRepos] = useState<Map<string, string[]>>(new Map());
  const [days, setDays] = useState<Day[]>([]);
  useEffect(() => {
    if (!nearby) return;
    const controller = new AbortController();
    fetch("https://github-contributions-api.jogruber.de/v4/chaitu0608?y=last", {
      signal: controller.signal,
    })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (Array.isArray(data?.contributions)) setDays(data.contributions);
      })
      .catch(() => {}); // The GitHub link remains available offline.
    async function loadRepos() {
      const dates = new Map<string, string[]>();
      for (let page = 1; ; page++) {
        const response = await fetch(
          `https://api.github.com/users/chaitu0608/repos?type=owner&sort=created&direction=desc&per_page=100&page=${page}`,
          { signal: controller.signal },
        );
        if (!response.ok) break;
        const batch: Repo[] = await response.json();
        for (const repo of batch) {
          if (repo.fork) continue;
          const date = repo.created_at.slice(0, 10);
          dates.set(date, [...(dates.get(date) ?? []), repo.name]);
        }
        if (batch.length < 100 || Date.parse(batch[99].created_at) < Date.now() - 370 * 86400000) break;
      }
      setRepos(dates);
    }
    loadRepos().catch(() => {}); // Repo markers are optional.
    return () => controller.abort();
  }, [nearby]);

  const total = days.reduce((sum, day) => sum + day.count, 0);
  const offset = days.length ? new Date(days[0].date).getUTCDay() : 0;
  const weeks = Math.ceil((days.length + offset) / 7);
  const hasRepos = days.some(day => repos.has(day.date));
  return (
    <div ref={ref} className="activity-log">
      <a href={contactInfo.githubUrl}><Reveal text={headings.activity[0]} /> <Sketch>{headings.activity[1]}</Sketch> ↗</a>
      {days.length > 0 && (
        <>
          <div className="activity-weeks" style={{ gridTemplateColumns: `repeat(${weeks}, 1fr)` }}>
            {days.map(({ date, count, level }, index) => {
              const day = new Date(date);
              const column = Math.floor((index + offset) / 7) + 1;
              const names = repos.get(date);
              return (
                <div key={date} data-level={level}
                  title={`${date} · ${count} contributions${names ? " · New repo: " + names.join(", ") : ""}`}
                  style={{ gridColumn: column, gridRow: day.getUTCDay() + 2 }}>
                  {day.getUTCDate() <= 7 && day.getUTCDay() === 0 && column < weeks - 1 &&
                    <span>{day.toLocaleString("en", { month: "short", timeZone: "UTC" })}</span>}
                  {names && <b aria-hidden="true">✳</b>}
                </div>
              );
            })}
          </div>
          <div className="activity-key">
            Less {[0, 1, 2, 3, 4].map(level => <i key={level} data-level={level} />)} More
            {hasRepos && <span><b aria-hidden="true">✳</b> New repo</span>}
          </div>
          <div title={`${days[0].date} – ${days[days.length - 1].date}`}>
            <Reveal text={`${total.toLocaleString()} contributions in the last year`} />
          </div>
        </>
      )}
    </div>
  );
}
