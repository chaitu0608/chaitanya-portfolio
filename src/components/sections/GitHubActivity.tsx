import { LinkMark } from "@/components/sections/LinkMark";
import { ActivityModel } from "./SectionMiniatures";
import { Tilt } from "./Tilt";
import { headings } from "@/data/editorial";
import { useEffect, useRef, useState } from "react";
import { Reveal, Sketch } from "./Sketch";
import { useInView } from "motion/react";

type Day = { date: string; count: number; level: number };

type Repo = { created_at: string; fork: boolean; name: string };

export function GitHubActivity() {
  const ref = useRef<HTMLDivElement>(null);
  const nearby = useInView(ref, { once: true, margin: "400px" });
  const [repos, setRepos] = useState<Map<string, string[]>>(new Map());
  const [unavailable, setUnavailable] = useState(false);
  const [days, setDays] = useState<Day[]>([]);
  useEffect(() => {
    if (!nearby) return;
    const controller = new AbortController();
    fetch("https://github-contributions-api.jogruber.de/v4/chaitu0608?y=last", {
      signal: controller.signal,
    })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (Array.isArray(data?.contributions) && data.contributions.length) setDays(data.contributions);
        else setUnavailable(true);
      })
      .catch(() => { if (!controller.signal.aborted) setUnavailable(true); });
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

  // Only the readout changes as the pointer crosses the year.
  const readout = useRef<HTMLSpanElement>(null);
  function inspect(index?: number) {
    if (!readout.current) return;
    const day = index === undefined ? undefined : days[index];
    readout.current.textContent = day
      ? [day.date, day.count + (day.count === 1 ? " contribution" : " contributions"),
          ...(repos.get(day.date) ?? [])].join(" · ")
      : "Past year";
  }
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const offset = days.length ? new Date(days[0].date).getUTCDay() : 0;
  const weeks = Math.ceil((days.length + offset) / 7);
  const activeDays = days.filter(day => day.count > 0).length;
  const hasRepos = days.some(day => repos.has(day.date));
  // Hold the calendar's exact space while it loads, so nothing below it moves.
  const loading = !days.length && !unavailable;
  return (
    <div ref={ref} className="activity-log">
      <div className="activity-heading">
        <h3>{loading ? <svg className="section-model" viewBox="0 0 120 100" aria-hidden="true" /> : days.length > 0 && <Tilt><ActivityModel days={days} /></Tilt>}<span><Reveal text={headings.activity[0]} /> <Sketch>{headings.activity[1]}</Sketch></span></h3>
        {unavailable && <a className="bracket-link" href="https://github.com/chaitu0608?tab=overview">View activity on GitHub<LinkMark /></a>}
        {!!days.length && <span>{total.toLocaleString()} contributions · {activeDays} active days</span>}
        {loading && <span aria-hidden="true" style={{ visibility: "hidden" }}>1,000 contributions · 100 active days</span>}
      </div>
      {loading && (
        <div aria-hidden="true" style={{ visibility: "hidden" }}>
          <div className="activity-weeks" style={{ gridTemplateColumns: "repeat(53, minmax(0, 1fr))" }}>
            {[2, 3, 4, 5, 6, 7, 8].map(row => <button key={row} type="button" disabled style={{ gridColumn: 1, gridRow: row }} />)}
          </div>
          <div className="activity-footer">
            <span>Past year</span>
            <div className="activity-key">Less <i /><i /><i /><i /><i /> More</div>
          </div>
        </div>
      )}
      {days.length > 0 && (
        <>
          <div className="activity-weeks" role="group" aria-label="Daily contributions"
            onPointerLeave={event => { if (event.pointerType === "mouse") inspect(); }}
            style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}>
            {days.map(({ date, count, level }, index) => {
              const day = new Date(date);
              const column = Math.floor((index + offset) / 7) + 1;
              const names = repos.get(date);
              return (
                <button key={date} type="button" data-level={level}
                  tabIndex={index === days.length - 1 ? 0 : -1}
                  onPointerEnter={() => inspect(index)}
                  onFocus={() => inspect(index)}
                  onBlur={() => inspect()}
                  onClick={() => inspect(index)}
                  onKeyDown={event => {
                    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key];
                    if (!step) return;
                    event.preventDefault();
                    const target = event.currentTarget.parentElement?.children[index + step];
                    if (target instanceof HTMLButtonElement) target.focus({ preventScroll: true });
                  }}
                  aria-label={`${date} · ${count} contributions${names ? " · New repo: " + names.join(", ") : ""}`}
                  style={{ gridColumn: column, gridRow: day.getUTCDay() + 2 }}>
                  {day.getUTCDate() <= 7 && day.getUTCDay() === 0 && column < weeks - 1 &&
                    <span>{day.toLocaleString("en", { month: "short", timeZone: "UTC" })}</span>}
                  {names && <b aria-hidden="true">✳</b>}
                </button>
              );
            })}
          </div>
          <div className="activity-footer">
            <span ref={readout}>Past year</span>
            <div className="activity-key">
              Less {[0, 1, 2, 3, 4].map(level => <i key={level} data-level={level} />)} More
              {hasRepos && <span><b aria-hidden="true">✳</b> New repo</span>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
