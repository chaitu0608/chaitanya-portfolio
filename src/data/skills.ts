import { projects } from "./portfolio";
import { lab } from "./lab";
const evidence = new Map<string, { slug: string; title: string }[]>();
function add(tool: string, entry: { slug: string; title: string }) {
  const uses = evidence.get(tool) ?? [];
  uses.push(entry);
  evidence.set(tool, uses);
}
for (const p of projects) for (const tool of p.tech) add(tool, p);
for (const entry of lab)
  for (const tool of [
    "MCP",
    "FastAPI",
    "PyTorch",
    "TensorFlow",
    "ONNX",
    "SHAP",
  ]) {
    if (entry.description.includes(tool))
      add(tool, { slug: "lab", title: entry.title });
  }
export const tools = Array.from(evidence, ([tool, uses]) => ({ tool, uses }))
  .filter((row) => row.uses.length > 1)
  .sort((a, b) => b.uses.length - a.uses.length);
