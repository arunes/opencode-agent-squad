import type { Plugin } from "@opencode-ai/plugin";
import * as fs from "fs";
import * as path from "path";

interface MessageUsageRecord {
  id: string;
  sessionID?: string;
  agent: string;
  providerID: string;
  modelID: string;
  input: number;
  output: number;
  reasoning: number;
  cost: number;
}

export default (async ({ directory }) => {
  // Store latest usage per message ID so streaming updates reflect final counts without double-counting
  const messageUsage = new Map<string, MessageUsageRecord>();

  function updateTaskLogs() {
    const tasksDir = path.join(directory, ".tasks");
    if (!fs.existsSync(tasksDir)) return;

    // Aggregate by (agent, providerID, modelID)
    const aggregated = new Map<
      string,
      {
        agent: string;
        providerID: string;
        modelID: string;
        input: number;
        output: number;
        reasoning: number;
        cost: number;
      }
    >();

    let totalInput = 0;
    let totalOutput = 0;
    let totalReasoning = 0;
    let totalCost = 0;

    for (const msg of messageUsage.values()) {
      const key = `${msg.agent}::${msg.providerID}/${msg.modelID}`;
      const existing = aggregated.get(key) || {
        agent: msg.agent,
        providerID: msg.providerID,
        modelID: msg.modelID,
        input: 0,
        output: 0,
        reasoning: 0,
        cost: 0,
      };

      existing.input += msg.input;
      existing.output += msg.output;
      existing.reasoning += msg.reasoning;
      existing.cost += msg.cost;
      aggregated.set(key, existing);

      totalInput += msg.input;
      totalOutput += msg.output;
      totalReasoning += msg.reasoning;
      totalCost += msg.cost;
    }

    const rows: string[] = [];
    for (const record of aggregated.values()) {
      const total = record.input + record.output + record.reasoning;
      const modelLabel = record.providerID ? `${record.providerID}/${record.modelID}` : record.modelID;
      rows.push(
        `| \`${record.agent}\` | \`${modelLabel}\` | ${record.input.toLocaleString()} | ${record.output.toLocaleString()} | ${total.toLocaleString()} |`
      );
    }

    const grandTotal = totalInput + totalOutput + totalReasoning;
    const summaryTable = [
      "## Token Metrics",
      "| Agent / Role | Model | Input Tokens | Output Tokens | Total Tokens |",
      "| :--- | :--- | :--- | :--- | :--- |",
      ...(rows.length > 0 ? rows : ["| `none` | `none` | 0 | 0 | 0 |"]),
      `| **TOTAL** | | **${totalInput.toLocaleString()}** | **${totalOutput.toLocaleString()}** | **${grandTotal.toLocaleString()}** |`,
    ].join("\n");

    try {
      const taskEntries = fs.readdirSync(tasksDir, { withFileTypes: true });
      for (const entry of taskEntries) {
        if (entry.isDirectory()) {
          const logPath = path.join(tasksDir, entry.name, "log.md");
          if (fs.existsSync(logPath)) {
            const content = fs.readFileSync(logPath, "utf8");
            const metricsIndex = content.indexOf("## Token Metrics");
            let newContent = "";
            if (metricsIndex !== -1) {
              newContent = content.substring(0, metricsIndex).trimEnd() + "\n\n" + summaryTable + "\n";
            } else {
              newContent = content.trimEnd() + "\n\n" + summaryTable + "\n";
            }
            if (newContent !== content) {
              fs.writeFileSync(logPath, newContent, "utf8");
            }
          }
        }
      }
    } catch {
      // Ignore file write errors during async events
    }
  }

  return {
    event: async ({ event }) => {
      if (event.type === "message.updated") {
        const info = (event as any).properties?.info;
        if (info && info.role === "assistant" && info.id) {
          const tokens = info.tokens || {};
          const agent = info.mode || (info as any).agent || "default";
          const providerID = info.providerID || "";
          const modelID = info.modelID || "unknown";

          messageUsage.set(info.id, {
            id: info.id,
            sessionID: info.sessionID,
            agent,
            providerID,
            modelID,
            input: Number(tokens.input) || 0,
            output: Number(tokens.output) || 0,
            reasoning: Number(tokens.reasoning) || 0,
            cost: Number(info.cost) || 0,
          });

          updateTaskLogs();
        }
      } else if (event.type === "message.removed") {
        const messageID = (event as any).properties?.messageID;
        if (messageID && messageUsage.has(messageID)) {
          messageUsage.delete(messageID);
          updateTaskLogs();
        }
      }
    },
  };
}) satisfies Plugin;
