import {
  Experience,
  Education,
  Project,
  ContactInfo,
} from "@/types";
import { MEET_URL, RESUME_PATH } from "@/data/links";

/** Cloudinary-hosted static assets (migrated from public/) */
export const cloudinaryAssets = {
  og: "https://www.cdhamdhere.xyz/og.png",
  jio: "https://res.cloudinary.com/dlejfav7z/image/upload/v1780658902/jio_w3g71c.png",
  rxgpt:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1782286508/T09CL6WUBNU-U09CL6WUC1E-cf6b1918ac92-512_zvbvns.jpg",
  codecell:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780658847/codecell_vipmzf.png",
  padhle:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780658989/padhle_c9ruf7.png",
  starQuest:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780659033/StarQuest_myyvff.jpg",
  trustwipe:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780659095/trustwipe_jnfpug.jpg",
  tutelage:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780659130/tutelage_ddgcra.png",
  vertexSimulator:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780659152/Vertex-Simulator_qmgeh3.png",
  shieldeye:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780659718/shieldeye_pxr70b.png",
  zkMultiCloud:
    "https://res.cloudinary.com/dlejfav7z/image/upload/v1780666318/Screenshot_2026-06-05_at_7.01.23_PM_zxo7rg.png",
  verifyr: "/verifyr-preview.png",
} as const;

/** GitHub social preview for projects without a custom thumbnail */
export function githubOgPreview(owner: string, repo: string): string {
  return `https://opengraph.githubassets.com/1/${owner}/${repo}`;
}

/** Circular profile logo — sourced from PHOTOS[0] ("this is me") */
export const brandAssets = {
  avatar: "/avatar.png",
  favicon: "/favicon.png",
  avatarCloudinary:
    "https://res.cloudinary.com/dlejfav7z/image/upload/f_auto,q_auto,w_180,h_180,c_fill,r_max/v1780516051/WhatsApp_Image_2026-06-04_at_01.09.30_ambcsl.jpg",
} as const;

// Personal Information
export const personalInfo = {
  name: "Chaitanya Dhamdhere",
  nickname: "chaitu",
  title: "Engineer · Builder · Freelancer · Student · Business · Explorer",
  description:
    "21-year-old Computer Engineering student from Mumbai building full-stack apps, developer tools, and practical AI — from zero to something people actually use.",
  tagline: "I design, build, and ship software that people actually use.",
};

/** About section — typed in about.txt; `##` sections, `>` pull quotes, `//` comments */
export const aboutLines = [
  "## what I build",
  "Full-stack apps, *developer tools* and practical AI,",
  "taken from a rough idea to something people actually use.",
  "",
  "## getting it used",
  "Half the work starts after the code: positioning, launch posts,",
  "demos, docs and talking to the people who use it.",
  "I enjoy that half as much as the first. That's the *go-to-market* side.",
  "",
  "## how I think",
  "Systems, leverage and what it takes to ship in the real world.",
  "Into startups, *enterprise tech* and how companies get built.",
  "> I build. I learn. I ship.",
  "Most of what I make starts as a question I couldn't drop.",
] as const;

// Contact Information
export const contactInfo: ContactInfo = {
  email: "c.dhamdhere@somaiya.edu",
  phone: "+91 8369137838",
  location: "Mumbai, India",
  githubUrl: "https://github.com/chaitu0608",
  linkedinUrl: "https://www.linkedin.com/in/chaitanya-dhamdhere/",
  twitterUrl: "https://twitter.com/chaitu0608",
  resumeUrl: RESUME_PATH,
  meetUrl: MEET_URL,
};

/** Recruiter-facing meta — rendered as env vars in About identity pane */
export const aboutMeta = {
  role: "Engineer · Builder · GTM",
  location: contactInfo.location,
  status: "open to internships & collaborations",
  school: "KJ Somaiya College of Engineering, Mumbai · Computer Engineering",
} as const;

// Experience Data
export const experiences: Experience[] = [
  {
    title: "Founding Engineer",
    company: "OviGuide",
    location: "Bengaluru, Karnataka · Remote",
    period: "Nov 2026 - Present",
    logo: "/logos/oviguide.jpeg",
    logoFit: "contain",
    logoBg: "light",
    website: "https://oviguide.in",
    description:
      "I’m building OviGuide, a counselling platform that helps engineering applicants turn an entrance exam rank into a shortlist of colleges and branches.",
    achievements: [],
  },
  {
    title: "Full Stack Developer Intern",
    company: "RxGPT – HireX",
    location: "Mumbai, India",
    period: "Jun 2026 - Aug 2026",
    logo: cloudinaryAssets.rxgpt,
    logoFit: "cover",
    logoBg: "dark",
    website: "https://hirexai.space/",
    description:
      "HireX helps recruiters and college placement teams screen applicants and run interviews. I built the interfaces and backend services for AI voice interviews and job matching.",
    achievements: [
      "I integrated LiveKit for voice interviews tailored to each job description. I also built a WebSocket channel for live practice sessions and added speech recognition with Deepgram.",
      "I built the first version of Career Pilot, where candidates can check how well a role fits their profile, tailor a resume and track applications.",
      "For recruiters, I integrated a service that evaluates candidates’ technical portfolios and built API endpoints for portfolio reviews and resume scoring.",
    ],
  },
  {
    title: "Software Development Intern",
    company: "Jio Platforms Limited",
    location: "Mumbai, India",
    period: "Dec 2025 - Jan 2026",
    logo: cloudinaryAssets.jio,
    logoFit: "contain",
    logoBg: "light",
    description:
      "I designed interactions for AI learning games at Spectrum Jio and built KanbanFlow as my full-stack capstone.",
    achievements: [
      "Studied the Jio-Events webinar platform — UI architecture, data flow, and dev lifecycles.",
      "Designed frontend interactions for AI-driven learning games under Spectrum Jio.",
      "Shipped KanbanFlow as an end-to-end capstone project.",
    ],
  },
  {
    title: "Core Team · Community & Events",
    company: "KJSCE CodeCell",
    location: "Mumbai, India",
    period: "July 2024 - Present",
    logo: cloudinaryAssets.codecell,
    logoFit: "contain",
    logoBg: "light",
    website: "https://kjssecodecell.com/",
    description:
      "Growing KJSCE's technical community: workshops, national hackathons and the outreach that fills them.",
    achievements: [
      "Ran tech sessions for 200+ students across CP, dev, and Web3.",
      "Co-led national hackathons (DEVOPIA, HACK 8) — 500+ participants, 10K+ reach.",
    ],
  },
  {
    title: "Marketing & Operations",
    company: "Fresh@Home",
    location: "Mumbai, India",
    period: "2023-24",
    logo: "/logos/fresh-at-home.svg",
    logoFit: "cover",
    logoBg: "dark",
    website: "https://chaitanya-fruit-next.vercel.app/",
    description:
      "Marketing and operations for a direct-to-customer delivery business: pricing, demand and getting the word out.",
    achievements: [
      "Managed inventory and procurement across wholesale and retail — cut wastage, improved margins.",
      "Used sales trends and seasonal demand to guide stock and sourcing decisions.",
    ],
  },
];

// Education Data
export const education: Education[] = [
  {
    degree: "Bachelor of Technology in Computer Engineering",
    institution: "K.J. Somaiya College of Engineering",
    location: "Mumbai, India",
    period: "Jul. 2023 - May 2027",
    gpa: "Currently pursuing",
    icon: "🎓",
  },
];

export const categories = [
  "all", "systems", "web", "mobile", "cli", "ai/ml", "blockchain", "package", "desktop", "extension",
] as const;
export type Category = typeof categories[number];

export const projectFolders = [
  "systems & ML", "building now", "open source", "experiments", "earlier work",
] as const;
export type ProjectFolder = typeof projectFolders[number];

export interface PortfolioProject extends Project {
  id: string;
  group: ProjectFolder | "featured";
  event?: string;
  field?: string;
  story?: string;
  categories: Exclude<Category, "all">[];
  pullRequest?: string;
  walkthrough?: {
    flow: [string, string, string];
    decision: string;
    example: string;
  };
}

// Array order determines rank within each group.
export const projects: PortfolioProject[] = [
  {
    id: "zkmulticloud",
    field: "cloud infrastructure",
    story: "Draw a deployment across AWS, Azure or Google Cloud. ZkMultiCloud turns the repository and network settings into a Terraform plan you can review and run from your own cloud shell.",
    walkthrough: {
      flow: ["Repository", "Terraform plan", "Cloud shell"],
      decision: "The visual editor collects the repository, cloud provider and network settings. It generates Terraform configuration so the team can inspect the infrastructure before running anything in its own cloud account.",
      example: "For a web service, review the network, load balancer and database together. A pipeline diagram shows their relationships. The Terraform plan tells you which resources will change.",
    },
    group: "featured",
    categories: ["systems", "web"],
    title: "ZkMultiCloud",
    summary: "A visual editor for designing CI/CD pipelines across AWS, Azure and Google Cloud.",
    size: "wide",
    subtitle: "Zero-Trust DevSecOps Multi-Cloud Platform",
    description:
      "Web-based Zero-Trust DevSecOps platform to visually design, automate, and deploy multi-cloud CI/CD pipelines across AWS, Azure, and GCP using Terraform-based Infrastructure as Code.",
    problem:
      "Teams struggle to standardize secure CI/CD pipelines across multiple cloud providers without building separate tooling per environment.",
    solution:
      "Built a unified TypeScript platform with visual pipeline composition and Terraform-driven deployment workflows for AWS, Azure, and Google Cloud.",
    impact: [
      "Single workflow for multi-cloud pipeline design and delivery",
      "Zero-Trust DevSecOps framing for safer cloud operations",
      "Live web app deployed for portfolio demos and validation",
    ],
    highlights: [
      "Visual pipeline orchestration with IaC automation",
      "Cloud-agnostic flow covering AWS, Azure, and GCP",
    ],
    tech: ["TypeScript", "Terraform", "DevSecOps", "CI/CD", "AWS", "Azure", "GCP"],
    type: "Web Application",
    liveUrl: "https://zk-multi-cloud-frontend.vercel.app",
    thumbnail: cloudinaryAssets.zkMultiCloud,
  },
  {
    id: "friday",
    thumbnail: "/projects/friday-app.webp",
    group: "featured",
    field: "Personal AI for macOS · building now",
    story: "A private assistant that lives in the Mac’s notch. Say “Hey FRIDAY” or press ⌥Space, and talk over it when you change your mind. It remembers what matters, runs coding agents while you work and asks before it touches anything.",
    walkthrough: {
      flow: ["Voice or ⌥Space", "Router & memory", "Answer or approval"],
      decision: "A Swift app draws the notch and a Node.js core does the thinking, joined by JSON-RPC on a local socket. The core picks a brain for each question: cloud, free or on the Mac. If one is slow or fails, the next one answers. Memories, tasks and files only go to the model on the Mac.",
      example: "Ask it to run Codex on a project and the job works in the background. The newest builds add one live list of the coding agents you’re using, shortcut keys you can change, and replies over iMessage. Anything that would change files waits for a yes.",
    },
    categories: ["desktop", "ai/ml"],
    title: "FRIDAY",
    summary: "A private, local-first assistant in the Mac’s notch that listens, remembers and runs coding agents, and asks before it acts.",
    subtitle: "A private, local-first AI assistant for macOS",
    description: "A private, local-first AI assistant for macOS. It lives in the notch, answers by voice or text with cloud, free or on-device models, keeps its memory in plain Markdown on the Mac and runs coding agents in the background.",
    tech: ["Swift", "Node.js", "JSON-RPC", "Ollama"],
    type: "Desktop Application",
  },
  {
    id: "spendsense",
    field: "AI spending",
    story: "Enter your team’s AI plans and seat counts. A TypeScript rules engine compares them with vendor pricing and calculates savings from specific changes. Supabase stores the shareable audit.",
    walkthrough: {
      flow: ["Plans & seats", "Pricing rules", "Shared audit"],
      decision: "The Next.js form collects plans, seat counts and spend. TypeScript rules calculate savings using published prices. Supabase stores a shareable report so a teammate can inspect the same numbers.",
      example: "If a team pays for ten seats and needs seven, the report can show the cost of those three seats separately from a plan downgrade. That distinction matters when both changes affect the same subscription.",
    },
    group: "featured",
    categories: ["web"],
    title: "SpendSense",
    summary: "Compares AI subscriptions and shows where to cut monthly costs without signing up.",
    size: "tall",
    subtitle: "Free AI Spend Audit Tool",
    description:
      "Free AI tool spend audit — list your tools, plans, seats and monthly spend, get an instant shareable report with downgrades, seat fixes and savings math. Benchmarks 8 vendors (Cursor, Copilot, Claude, ChatGPT, Anthropic API, OpenAI API, Gemini, Windsurf) against public list pricing. Rule-based math, no login, under 3 minutes.",
    problem:
      "Teams overspend on overlapping AI subscriptions with no quick way to benchmark seats and plans.",
    solution:
      "Shipped a zero-login audit flow with vendor benchmarks, savings math, and shareable OG reports.",
    impact: [
      "8 AI vendors benchmarked against public list pricing",
      "Shareable report generated in under 3 minutes",
      "No auth required — frictionless lead-gen style UX",
    ],
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "Vercel", "Supabase", "Product Analytics", "Vercel OG"],
    type: "Web Application",
    thumbnail: "/projects/spend.jpg",
    liveUrl: "https://credex-intern.vercel.app/",
    githubUrl: "https://github.com/chaitu0608/credex-intern",
  },
  {
    id: "verifyr",
    field: "mobile testing",
    story: "Verifyr reads Android screenshots and the accessibility tree, then drives an emulator through Appium. It compares values against a website or API and saves step-by-step evidence when they differ.",
    walkthrough: {
      flow: ["Screen & UI tree", "Appium action", "Value check"],
      decision: "A vision-language model chooses one action at a time. Appium carries it out and the Python loop captures the next screen. Step limits and repeated-state checks keep a stuck run from continuing indefinitely.",
      example: "A checkout test can reach the right screen and still fail. Verifyr compares the displayed price with the web or API value and saves the steps leading to the mismatch.",
    },
    group: "featured",
    categories: ["mobile", "ai/ml", "cli", "web"],
    title: "Verifyr",
    summary: "Drives Android apps on an emulator and checks on-screen values against a website or API.",
    size: "wide",
    subtitle: "Autonomous Mobile QA Agent",
    description:
      "Verifyr is an autonomous mobile QA agent that drives a real Android app on an emulator using a vision-language model: it reads each screen (screenshot + accessibility tree), decides one action at a time, executes through Appium, and repeats until the goal is reached. It can verify what the app displays against a source-of-truth value from a website or API.",
    problem:
      "Mobile QA teams need reliable, repeatable checks that reconcile live app UI against web and API sources of truth — without brittle manual test scripts.",
    solution:
      "Built an importable Python engine with CLI agent, parity checker, and a FastAPI + React dashboard — live WebSocket step streaming, scheduled checks, Supabase-backed auth and artifacts, and eval harness for Pass@N reliability.",
    impact: [
      "Three surfaces on one engine: CLI agent, parity checker, and web dashboard",
      "Reliability backstops: loop detection, error tolerance, step budgets, verifier gating",
      "Structured per-step artifacts and evaluation harness for measuring agent reliability",
    ],
    highlights: [
      "VLM-driven agent loop with Appium + accessibility tree observations",
      "Web-to-mobile parity reconciliation across web, API, and live app UI",
      "Dockerized deployment with Supabase Auth, Postgres, and Storage",
    ],
    tech: [
      "Python",
      "FastAPI",
      "React",
      "TypeScript",
      "Appium",
      "VLM",
      "Supabase",
      "Docker",
    ],
    type: "Full Stack Application",
    thumbnail: cloudinaryAssets.verifyr,
    githubUrl: "https://github.com/tkshsbcue/Verifyr",
  },
  {
    id: "ensure",
    story: "At ETHGlobal Mumbai, we split publishing from approval. A Git build and its file hashes go to IPFS. The owner signs a release, and visitors can verify every file against the manifest behind the ENS name.",
    walkthrough: {
      flow: ["Git commit", "IPFS preview", "ENS approval"],
      decision: "On protected names, a publisher can stage a build without permission to replace the live site. The owner reviews the preview and signs the release. A manifest on IPFS records the hash of each file.",
      example: "A visitor can resolve the ENS name, check the approval and compare the files with the manifest. A changed script fails that comparison. The owner can roll back to an approved version without rebuilding it.",
    },
    group: "featured",
    categories: ["blockchain", "web", "systems"],
    title: "ENSure",
    event: "ETHGlobal Mumbai",
    thumbnail: "/projects/ensure.jpg",
    summary: "Deploys sites from Git to IPFS and verifies the approved release behind an ENS name.",
    type: "Blockchain",
    subtitle: "Deploys sites from Git to IPFS and verifies the approved release behind an ENS name.",
    description: "Built at ETHGlobal Mumbai. A website can change after its owner approves a release. ENSure lets visitors check the published files against the signed release.",
    tech: ["ENSv2", "IPFS", "Git"],
    solution: "A publisher builds a Git commit and pins its files and manifest to IPFS. The owner reviews a preview and signs off before promotion.",
    highlights: ["The check verifies the approved release. It does not assess the safety of its contents."],
    githubUrl: "https://github.com/chaitu0608/ENSure",
  },
  {
    id: "trustwipe",
    walkthrough: {
      flow: ["Device", "Erase & verify", "Signed certificate"],
      decision: "The erasure method depends on the operating system and storage device. The device runs the wipe. A separate Node.js service signs a certificate that records the result.",
      example: "When a device changes hands, the recipient can check the certificate signature offline. The signature detects changes to the record. Confidence in the wipe itself depends on the method and the verification performed on the device.",
    },
    group: "featured",
    categories: ["desktop", "systems", "mobile"],
    title: "TrustWipe",
    event: "SIH 2025 · Smart India Hackathon",
    subtitle: "Verifiable data destruction across operating systems.",
    story: "How can you prove a device was wiped before it changes hands? TrustWipe pairs platform-specific erasure on Windows, Linux and Android with a Node.js service that signs tamper-evident certificates of destruction.",
    description: "The erasure workflow follows NIST SP 800-88 guidance. Each certificate uses SHA-256 and a digital signature so a recipient can check its integrity.",
    tech: ["Python", "Node.js", "Electron", "PKI", "React Native", "Bash", "PowerShell"],
    type: "Device security",
    thumbnail: cloudinaryAssets.trustwipe,
    liveUrl: "https://trustwipe.vercel.app/",
    githubUrl: "https://github.com/vivekjain488/TrustWipe",
  },
  {
    id: "marg",
    group: "systems & ML",
    categories: ["systems", "ai/ml", "web"],
    title: "Marg",
    summary: "Simulates payment gateway outages and compares routing strategies while a fraud model flags transactions for review.",
    type: "systems & ML",
    subtitle: "Simulates payment gateway outages and compares routing strategies while a fraud model flags transactions for review.",
    description: "A payment gateway can slow down or fail mid-session. Marg lets you inject an outage and watch the routing policy learn from each simulated payment.",
    tech: ["Thompson sampling", "SHAP", "SQLite"],
    solution: "A fraud model sends risky transactions to review or blocks them. Only approved examples reach the simulated gateways. A separate explanation step cannot change the decision.",
    highlights: ["Windowed Thompson sampling routed 88.26% of simulated payments successfully, compared with 79.82% for round-robin. No real payments were sent."],
    thumbnail: "/projects/marg.jpg",
    githubUrl: "https://github.com/chaitu0608/Marg-",
  },
  {
    id: "nigrani",
    group: "systems & ML",
    categories: ["ai/ml", "systems", "web"],
    title: "Nigrani",
    summary: "Ranks suspicious trades for analysts and explains signs of wash trading, circular trading and pump-and-dump schemes.",
    type: "systems & ML",
    subtitle: "Ranks suspicious trades for analysts and explains signs of wash trading, circular trading and pump-and-dump schemes.",
    description: "An analyst has time to investigate only a fraction of daily trades. Nigrani groups activity by account and day, then ranks alerts to fit the review queue.",
    tech: ["SHAP", "FastAPI", "MCP"],
    solution: "Analysts can inspect the features behind each score, explore connected accounts and escalate an alert to a case.",
    highlights: ["An alert is a lead. The analyst decides whether to file a report."],
    thumbnail: "/projects/nigrani.jpg",
    liveUrl: "https://nigrani-demo.onrender.com/dashboard",
    githubUrl: "https://github.com/chaitu0608/nigrani",
  },
  {
    id: "reprove",
    thumbnail: "/projects/reprove.svg",
    group: "systems & ML",
    categories: ["cli", "systems", "package"],
    title: "Reprove",
    summary: "Reproduces security findings in a test app, proposes a patch and reruns the same check to verify the fix.",
    type: "systems & ML",
    subtitle: "Reproduces security findings in a test app, proposes a patch and reruns the same check to verify the fix.",
    description: "A scanner warning is hard to evaluate without a repeatable test. Reprove checks a finding against an authorised test app and records what happened.",
    tech: ["Python", "MCP", "CLI"],
    solution: "It proposes a small patch and replays the original check against the updated app.",
    highlights: ["If the replay cannot confirm a fix, the result stays inconclusive."],
    githubUrl: "https://github.com/chaitu0608/reprove",
  },
  {
    id: "countersign",
    group: "featured",
    field: "Credit underwriting · prototype",
    story: "How much of a business’s deposits are sales? Countersign checks bank statements against GST returns, flags money moving in circles and gives a partner bank a signed record it can verify.",
    walkthrough: {
      flow: ["Bank & GST records", "Cash flow analysis", "Signed file"],
      decision: "MiniLM and LightGBM classify transactions. A NetworkX graph traces transfers that return to the borrower. The system runs 5,000 repayment scenarios and signs a Merkle root with Ed25519 so another lender can check the evidence.",
      example: "A shop transfers money to a related account and receives it back. The analyst can trace the loop before counting the deposit as revenue. The demo uses synthetic borrowers and statements.",
    },
    categories: ["web", "ai/ml"],
    title: "Countersign",
    summary: "Compares bank statements with GST returns, flags circular transfers and produces a credit assessment a second lender can verify.",
    type: "systems & ML",
    subtitle: "Compares bank statements with GST returns, flags circular transfers and produces a credit assessment a second lender can verify.",
    description: "Transfers between related accounts can inflate a business’s apparent revenue. Countersign reconciles deposits with GST returns before estimating repayment capacity.",
    tech: ["LightGBM", "MiniLM", "NetworkX", "Ed25519"],
    solution: "It flags money moving in circles, stress-tests cash flow and seals the evidence so a partner bank can verify the calculation.",
    highlights: ["The demo uses fictional borrowers and synthetic bank statements."],
    thumbnail: "/projects/countersign.jpg",
    liveUrl: "https://countersign-credit.vercel.app",
    githubUrl: "https://github.com/chaitu0608/Countersign",
  },
  {
    id: "vocallens",
    group: "building now",
    categories: ["ai/ml", "web"],
    title: "VocalLens",
    summary: "Search documents by voice or text in multiple languages and jump to the page behind each answer.",
    type: "building now",
    subtitle: "Search documents by voice or text in multiple languages and jump to the page behind each answer.",
    description: "Search documents by voice or text in multiple languages and jump to the page behind each answer.",
    tech: ["ai/ml", "web"],
    thumbnail: "/projects/vocal.jpg",
    liveUrl: "https://vocallens-eight.vercel.app",
  },
  {
    id: "go-agent-harness",
    thumbnail: "/projects/go-agent-harness.svg",
    group: "building now",
    categories: ["systems", "cli", "ai/ml"],
    title: "Go Agent Harness",
    summary: "A Go coding agent that runs tools in a loop and reuses prompt context between model calls.",
    type: "building now",
    subtitle: "A Go coding agent that runs tools in a loop and reuses prompt context between model calls.",
    description: "A Go coding agent that runs tools in a loop and reuses prompt context between model calls.",
    tech: ["systems", "cli", "ai/ml"],
  },
  {
    id: "proofgraph",
    thumbnail: "/projects/proofgraph.svg",
    group: "building now",
    categories: ["systems", "cli", "ai/ml"],
    title: "ProofGraph",
    summary: "A prototype that splits coding tasks across isolated Git worktrees and routes failed checks to a human reviewer.",
    type: "building now",
    subtitle: "A prototype that splits coding tasks across isolated Git worktrees and routes failed checks to a human reviewer.",
    description: "A prototype that splits coding tasks across isolated Git worktrees and routes failed checks to a human reviewer.",
    tech: ["systems", "cli", "ai/ml"],
  },
  {
    id: "swarmui",
    thumbnail: "/projects/swarmui.svg",
    group: "building now",
    categories: ["extension", "web"],
    title: "SwarmUI",
    summary: "A Chrome extension and demo for choreographing multiple cursors on the same page.",
    type: "building now",
    subtitle: "A Chrome extension and demo for choreographing multiple cursors on the same page.",
    description: "A Chrome extension and demo for choreographing multiple cursors on the same page.",
    tech: ["extension", "web"],
  },
  {
    id: "agent-stack",
    group: "open source",
    categories: ["cli", "web", "ai/ml"],
    title: "Agent Stack",
    summary: "A guide to 20 open-source agent tools, with a CLI that checks local installations and a dashboard that shows what’s connected.",
    type: "open source",
    subtitle: "A guide to 20 open-source agent tools, with a CLI that checks local installations and a dashboard that shows what’s connected.",
    description: "I organised 20 open-source tools into a field guide and built a dashboard that shows which ones are available locally.",
    tech: ["CLI", "Claude Code", "Obsidian"],
    solution: "My doctor CLI checks installations. Companion scripts prepare credited copies, run project-specific checks and collect reports. I wrote setup guides and Claude Code skills for each tool.",
    highlights: ["Each upstream team owns its software. The guides, integration scripts and dashboard are my work."],
    thumbnail: "/projects/stack.jpg",
    liveUrl: "https://chaitanya-agent-stack.vercel.app",
    githubUrl: "https://github.com/chaitu0608/agent-stack",
  },
  {
    id: "gemini-tooling",
    thumbnail: "/projects/gemini-tooling.svg",
    group: "open source",
    categories: ["ai/ml", "cli", "package", "extension"],
    title: "Gemini tooling",
    summary: "I added setup guides, agent skills and change logs to four credited copies of Gemini SDKs and CLI extensions.",
    type: "open source",
    subtitle: "I added setup guides, agent skills and change logs to four credited copies of Gemini SDKs and CLI extensions.",
    description: "I maintain four credited copies for Agent Stack. Each change log identifies the upstream revision and lists the files I added or updated. These changes live in my repositories.",
    tech: ["Gemini CLI", "TypeScript", "Python"],
  },
  {
    id: "clinqy",
    thumbnail: "/projects/clinqy.svg",
    group: "open source",
    categories: ["desktop", "ai/ml"],
    title: "Clinqy",
    summary: "Proposed a shared way to connect AI providers across platforms in Clinqy.",
    type: "open source",
    subtitle: "Proposed a shared way to connect AI providers across platforms in Clinqy.",
    description: "Proposed a shared way to connect AI providers across platforms in Clinqy.",
    tech: ["desktop", "ai/ml"],
    liveUrl: "https://clinqy.xyz/",
    pullRequest: "https://github.com/Amrit-Nigam/clinqy/pull/23",
  },
  {
    id: "tensorwitness",
    thumbnail: "/projects/tensorwitness.svg",
    group: "experiments",
    categories: ["systems", "ai/ml", "package"],
    title: "TensorWitness",
    summary: "Inspects activations and loss in small neural networks and compares model behaviour across PyTorch, TensorFlow and ONNX.",
    type: "experiments",
    subtitle: "Inspects activations and loss in small neural networks and compares model behaviour across PyTorch, TensorFlow and ONNX.",
    description: "Inspects activations and loss in small neural networks and compares model behaviour across PyTorch, TensorFlow and ONNX.",
    tech: ["systems", "ai/ml", "package"],
    githubUrl: "https://github.com/chaitu0608/tensorwitness",
  },
  {
    id: "vouch",
    group: "experiments",
    categories: ["systems", "desktop", "cli"],
    title: "Vouch",
    summary: "Records browser and Mac agent actions in a hash chain so someone else can review the evidence for each step.",
    type: "experiments",
    subtitle: "Records browser and Mac agent actions in a hash chain so someone else can review the evidence for each step.",
    description: "Records browser and Mac agent actions in a hash chain so someone else can review the evidence for each step.",
    tech: ["systems", "desktop", "cli"],
    thumbnail: "/projects/vouch.jpg",
    liveUrl: "https://vouch-chaitu0608.vercel.app",
    githubUrl: "https://github.com/chaitu0608/vouch",
  },
  {
    id: "argus",
    thumbnail: "/projects/argus.svg",
    group: "experiments",
    categories: ["ai/ml", "systems", "cli"],
    title: "Argus",
    summary: "Checks transactions before an agent wallet signs, combining static checks with cited DeFi incident reports.",
    type: "experiments",
    subtitle: "Checks transactions before an agent wallet signs, combining static checks with cited DeFi incident reports.",
    description: "Checks transactions before an agent wallet signs, combining static checks with cited DeFi incident reports.",
    tech: ["ai/ml", "systems", "cli"],
    githubUrl: "https://github.com/chaitu0608/Argus",
  },
  {
    id: "forescale",
    thumbnail: "/projects/forescale.svg",
    group: "experiments",
    categories: ["ai/ml", "systems", "web"],
    title: "ForeScale",
    summary: "Forecasts cloud workloads and compares five scaling policies in a simulator.",
    type: "experiments",
    subtitle: "Forecasts cloud workloads and compares five scaling policies in a simulator.",
    description: "Forecasts cloud workloads and compares five scaling policies in a simulator.",
    tech: ["ai/ml", "systems", "web"],
  },
  {
    id: "signet",
    thumbnail: "/projects/signet.svg",
    group: "experiments",
    categories: ["blockchain", "web", "ai/ml"],
    title: "Signet",
    summary: "Turns signed Git pushes into AI-reviewed attestations on Base Sepolia.",
    type: "experiments",
    subtitle: "Turns signed Git pushes into AI-reviewed attestations on Base Sepolia.",
    description: "Turns signed Git pushes into AI-reviewed attestations on Base Sepolia.",
    tech: ["blockchain", "web", "ai/ml"],
    githubUrl: "https://github.com/chaitu0608/signet",
  },
  {
    id: "jobpilot",
    thumbnail: "/projects/jobpilot.svg",
    group: "experiments",
    categories: ["web", "cli", "systems"],
    title: "JobPilot",
    summary: "A local job-search workspace with browser tools that agents can use through MCP.",
    type: "experiments",
    subtitle: "A local job-search workspace with browser tools that agents can use through MCP.",
    description: "A local job-search workspace with browser tools that agents can use through MCP.",
    tech: ["web", "cli", "systems"],
    githubUrl: "https://github.com/chaitu0608/jobpilot",
  },
  {
    id: "aurafit",
    thumbnail: "/projects/aurafit.svg",
    group: "earlier work",
    categories: ["mobile"],
    title: "AuraFit",
    summary: "Logs workouts offline on iPhone and syncs training data with Apple Health.",
    type: "earlier work",
    subtitle: "Logs workouts offline on iPhone and syncs training data with Apple Health.",
    description: "Logs workouts offline on iPhone and syncs training data with Apple Health.",
    tech: ["mobile"],
    githubUrl: "https://github.com/chaitu0608/AuraFit",
  },
  {
    id: "shieldeye",
    group: "earlier work",
    categories: ["web", "systems"],
    title: "ShieldEye",
    summary: "Scans URLs and visualises the warning signs behind a threat assessment.",
    size: "hero",
    subtitle: "Advanced Threat Detection System",
    description:
      "Production-ready, full-stack cyberattack detection and visualization platform that identifies, analyzes, and classifies 12+ URL-based attacks in real time. Built for SIH 2025 | Team ShieldEye. Detects SQL Injection (error/union/time/blind), XSS (reflected/stored/DOM), SSRF, Directory Traversal, Command Injection, LFI/RFI, XXE, Web Shell Upload, Credential Stuffing, Brute Force, HTTP Parameter Pollution, and Typosquatting.",
    problem:
      "Security teams need fast, explainable URL threat analysis without spinning up heavy enterprise tooling.",
    solution:
      "Built a full-stack detector with real-time classification, attack dashboards, and ML-assisted pattern matching across 12+ attack vectors.",
    impact: [
      "12+ attack types detected in real time with visual breakdowns",
      "Deployed production instance on Vercel for demos and SIH judging",
      "End-to-end stack: scanning engine, API layer, and interactive UI",
    ],
    highlights: [
      "Unified detection pipeline for SQLi, XSS, SSRF, and traversal variants",
      "Attack visualization for non-technical stakeholders",
    ],
    tech: ["Full-Stack", "Real-time", "Security", "AI/ML", "Visualization"],
    type: "Web Application",
    thumbnail: cloudinaryAssets.shieldeye,
    liveUrl: "https://shieldeye.vercel.app",
    githubUrl: "https://github.com/vivekjain488/ShieldEye",
  },
  {
    id: "tutelage",
    group: "featured",
    field: "Mobile learning",
    story: "A shared study library for CA, CS and CMA students. Find notes by book or topic, save them for revision and discuss questions with mentors.",
    categories: ["mobile"],
    title: "Tutelage",
    summary: "A study community where CA, CS and CMA students can search, share and bookmark materials.",
    size: "half",
    subtitle: "Educational Social Platform",
    description:
      "Full-featured educational social platform for Indian professional certification students (CA, CS, CMA). Allows users to share study materials, organize content by books and topics, build personalized learning feeds, connect with mentors, and interact via likes, comments, and bookmarks. Mobile app built with React Native + Expo, backend with Node.js/Express and MongoDB, OTP-based auth, AWS S3 storage and extensive post/topic models.",
    tech: ["React Native", "Expo", "TypeScript", "Node.js", "Express", "MongoDB", "AWS S3"],
    type: "Mobile Application",
    thumbnail: cloudinaryAssets.tutelage,
  },
  {
    id: "starquest",
    group: "earlier work",
    categories: ["blockchain", "web"],
    title: "StarQuest",
    summary: "An ETHGlobal prototype that connects a wallet to on-chain quests and rewards.",
    size: "half",
    subtitle: "ETHGlobal Project",
    description:
      "A decentralized application built for ETHGlobal hackathon focusing on blockchain integration and smart contract development. Features include user authentication, transaction management, and real-time updates.",
    tech: ["React", "Solidity", "Web3.js", "Ethereum", "IPFS", "MetaMask"],
    type: "Web3 Application",
    thumbnail: cloudinaryAssets.starQuest,
  },
  {
    id: "vertex-cover-simulator",
    group: "earlier work",
    categories: ["web"],
    title: "Vertex Cover Simulator",
    summary: "Explore how choosing vertices covers the edges of a graph.",
    size: "third",
    subtitle: "Algorithm Visualization",
    description:
      "Interactive visualization tool for understanding vertex cover algorithms. Features step-by-step execution, performance metrics, and educational content for computer science students.",
    tech: ["JavaScript", "D3.js", "HTML5", "CSS3", "Algorithm Visualization"],
    type: "Web Application",
    thumbnail: cloudinaryAssets.vertexSimulator,
    liveUrl: "https://bhoumishgrover.github.io/Vertex-Cover-Simulator/",
    githubUrl: "https://github.com/BhoumishGrover/Vertex-Cover-Simulator",
  },
  {
    id: "padhle",
    group: "earlier work",
    categories: ["web"],
    title: "Padhle",
    summary: "A student portal for organising coursework and learning materials.",
    size: "third",
    subtitle: "Learning Management System",
    description:
      "Role-based system with attendance tracking and course management. AJAX-powered interface with real-time updates. Secure session management and SQL injection prevention.",
    tech: ["AJAX", "PHP", "MySQL", "JavaScript", "HTML/CSS"],
    type: "Web Application",
    thumbnail: cloudinaryAssets.padhle,
    liveUrl: undefined,
    githubUrl: "https://github.com/chaitu0608/padhle",
  },
  {
    id: "journalmate",
    thumbnail: "/projects/journalmate.svg",
    group: "earlier work",
    categories: ["desktop"],
    title: "JournalMate",
    summary: "A desktop journal for writing and revisiting entries in JavaFX.",
    size: "third",
    subtitle: "JavaFX Desktop App",
    description:
      "Built a secure and user-friendly digital diary application with a dynamic JavaFX interface, focusing on smooth navigation and interactivity. Implemented robust features like password-protected access and rich-text content editing.",
    tech: ["JavaFX", "Java", "SQLite", "CSS", "OOPM"],
    type: "Desktop Application",
    githubUrl: "https://github.com/chaitu0608/JournalMate",
  },
];

// Retained for reference, excluded from site lists and search.
export const retiredProjects: Project[] = [
  {
    title: "Next-Ama App",
    size: "third",
    subtitle: "Full Stack Authentication",
    description:
      "Built a robust full-stack authentication system using Next.js (App Router), TypeScript, and MongoDB, following best practices from the 'Chai aur Code' Next.js Auth playlist.",
    tech: ["Next.js", "TypeScript", "MongoDB", "Authentication", "Tailwind CSS", "Prisma", "NextAuth.js"],
    type: "Full Stack Application",
    githubUrl: "https://github.com/chaitu0608/next-ama-app",
    thumbnail: githubOgPreview("chaitu0608", "next-ama-app"),
  },
  {
    title: "Weather App",
    size: "third",
    subtitle: "React Weather Dashboard",
    description:
      "A responsive weather application built with React featuring real-time weather data, location-based forecasts, and interactive charts. Includes dark/light mode and offline capabilities.",
    tech: ["React", "JavaScript", "API Integration", "Chart.js", "CSS3", "Responsive Design"],
    type: "Web Application",
    githubUrl: "https://github.com/chaitu0608/weather-app",
    thumbnail: githubOgPreview("chaitu0608", "weather-app"),
  },
];

export const featuredProjects = projects.filter((p) => p.group === "featured");
export const archiveProjects = projects.filter((p) => p.group !== "featured");
