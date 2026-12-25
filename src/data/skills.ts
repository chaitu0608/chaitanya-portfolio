export interface SkillCategory {
  id: string;
  label: string;
  mod: string;
  skills: string[];
}

/** Tools without a logo. The rest keep a space for theirs while the icons load. */
export const skillsWithoutIcon = new Set([
  "Gemini", "Ollama", "LightGBM", "MiniLM", "NetworkX", "TreeSHAP", "Go", "S3", "GitHub Actions",
]);

export const skillCategories: SkillCategory[] = [
  {
    id: "frontend",
    label: "Web interfaces",
    mod: "MOD_01",
    skills: [
      "HTML",
      "CSS",
      "JavaScript",
      "TypeScript",
      "React",
      "Next.js",
      "Tailwind CSS",
      "Vite",
      "Electron",
      "D3.js",
      "Chart.js",
      "Bootstrap",
      "Material UI",
      "ShadCN",
      "Framer Motion",
      "Aceternity UI",
      "Magic UI",
    ],
  },
  {
    id: "backend",
    label: "APIs & databases",
    mod: "MOD_02",
    skills: [
      "Node.js",
      "Express",
      "FastAPI",
      "MongoDB",
      "PostgreSQL",
      "SQL",
      "SQLite",
      "Prisma",
      "Firebase",
      "Supabase",
    ],
  },
  {
    id: "mobile",
    label: "Mobile apps",
    mod: "MOD_03",
    skills: [
      "React Native",
      "Expo",
      "Appium",
      "Android Studio",
    ],
  },
  {
    id: "web3",
    label: "Blockchain",
    mod: "MOD_08",
    skills: ["Ethereum", "Solidity", "Web3.js", "Ethers.js", "IPFS"],
  },
  {
    id: "ai",
    label: "AI & automation",
    mod: "MOD_04",
    skills: ["OpenAI", "Anthropic", "Gemini", "Ollama", "LightGBM", "MiniLM", "NetworkX", "TreeSHAP", "Playwright"],
  },
  {
    id: "tools",
    label: "Design & development",
    mod: "MOD_05",
    skills: [
      "Git",
      "GitHub",
      "npm",
      "VS Code",
      "Postman",
      "Figma",
      "Canva",
    ],
  },
  {
    id: "languages",
    label: "Languages",
    mod: "MOD_06",
    skills: ["C", "C++", "Go", "Java", "Python", "Kotlin", "Swift", "PHP"],
  },
  {
    id: "cloud",
    label: "Cloud & deployment",
    mod: "MOD_07",
    skills: [
      "Docker",
      "Terraform",
      "AWS",
      "S3",
      "GitHub Actions",
      "Azure",
      "Google Cloud",
      "Vercel",
      "CI/CD",
      "DevSecOps",
    ],
  },
];
