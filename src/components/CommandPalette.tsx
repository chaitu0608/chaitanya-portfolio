import { Command } from "cmdk";
import { useState, useEffect } from "react";
import { sections } from "@/data/navigation";
import { getResumePath } from "@/lib/resume";
import { contactInfo } from "@/data/portfolio";
export function CommandPalette({
  onContactClick,
}: {
  onContactClick: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    const show = () => setOpen(true);
    window.addEventListener("keydown", key);
    window.addEventListener("open-command-palette", show);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("open-command-palette", show);
    };
  }, []);
  const commands: [string, () => void][] = [
    ...[...sections, "Lab", "Stack", "Photos"].map(
      (s): [string, () => void] => [
        s,
        () => document.getElementById(s.toLowerCase())?.scrollIntoView(),
      ],
    ),
    ["Email me", onContactClick],
    ["Resume", () => location.assign(getResumePath())],
    ["Book a call", () => location.assign("/meet")],
    ["GitHub", () => location.assign(contactInfo.githubUrl)],
    ["LinkedIn", () => location.assign(contactInfo.linkedinUrl)],
  ];
  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Portfolio commands"
      loop
    >
      <Command.Input
        aria-label="Search commands"
        placeholder="Find a section or action…"
      />
      <Command.List data-lenis-prevent>
        <Command.Empty>No matches</Command.Empty>
        {commands.map(([label, run]) => (
          <Command.Item
            key={label}
            onSelect={() => {
              setOpen(false);
              run();
            }}
          >
            {label}
          </Command.Item>
        ))}
      </Command.List>
    </Command.Dialog>
  );
}
