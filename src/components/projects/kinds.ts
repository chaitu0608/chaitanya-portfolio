import type { ReactElement } from "react";
import { ChainArt, DesktopArt, MobileArt, StackArt, WebArt } from "./kind-art";

// Every project type gets its own cartridge colour, a short code and a label
// drawing. The drawing doubles as the placeholder when a project has no
// screenshot, so a missing image still looks deliberate.

export type Kind = {
  code: string;
  name: string;
  /** shell colour, and a darker tone for ridges and shadow */
  shell: string;
  deep: string;
  Art: () => ReactElement;
};

export const KINDS: Record<string, Kind> = {
  "Full Stack Application": { code: "FS", name: "full stack", shell: "#ff5b3a", deep: "#b8341b", Art: StackArt },
  "Web Application": { code: "WEB", name: "web app", shell: "#5b72ff", deep: "#3245b8", Art: WebArt },
  "Desktop Application": { code: "DSK", name: "desktop", shell: "#ffc94d", deep: "#c4901d", Art: DesktopArt },
  "Mobile Application": { code: "MOB", name: "mobile", shell: "#b48cff", deep: "#7a52c9", Art: MobileArt },
  "Web3 Application": { code: "W3", name: "web3", shell: "#ff6fae", deep: "#c2407c", Art: ChainArt },
};

export const kindOf = (type: string): Kind => KINDS[type] ?? KINDS["Web Application"];
