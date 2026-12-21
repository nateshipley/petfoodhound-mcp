import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.resolve(__dirname, "../src/index.js");

function runRpc(messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [serverPath], { stdio: ["pipe", "pipe", "pipe"] });
    const responses = [];
    let buf = "";
    child.stdout.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      let nl;
      while ((nl = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (line) responses.push(JSON.parse(line));
      }
    });
    child.on("error", reject);
    child.on("close", () => resolve(responses));

    for (const msg of messages) {
      child.stdin.write(`${JSON.stringify(msg)}\n`);
    }
    child.stdin.end();
  });
}

test("MCP handshake, tool discovery, and all 4 tools work end-to-end", async () => {
  const res = await runRpc([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "calculate_pet_food_unit_cost",
        arguments: { priceUsd: 54.99, weight: 30, unit: "lb", format: "dry-dog" },
      },
    },
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "estimate_monthly_feeding_cost",
        arguments: {
          petType: "dog",
          petWeightLb: 50,
          activity: "normal",
          priceUsd: 54.99,
          bagWeight: 30,
          format: "dry-dog",
        },
      },
    },
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "compare_pet_food_products",
        arguments: {
          productA: { name: "30 lb Dry", priceUsd: 54.99, weight: 30, format: "dry-dog" },
          productB: { name: "12-Pack Wet", priceUsd: 36.0, weight: 13, unit: "oz", packCount: 12, format: "wet-dog" },
        },
      },
    },
    {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "lookup_us_pet_food_benchmarks", arguments: { category: "dog" } },
    },
  ]);

  assert.equal(res.length, 6);
  assert.equal(res[0].result.serverInfo.name, "petfoodhound-mcp");
  assert.equal(res[1].result.tools.length, 4);

  const unit = JSON.parse(res[2].result.content[0].text);
  assert.equal(unit.pricePerLb, 1.83);
  assert.equal(unit.pricePer1000Kcal, 1.11);

  const monthly = JSON.parse(res[3].result.content[0].text);
  assert.ok(monthly.dailyKcal > 900 && monthly.dailyKcal < 1400);
  assert.ok(monthly.monthlyCostUsd > 25 && monthly.monthlyCostUsd < 50);

  const cmp = JSON.parse(res[4].result.content[0].text);
  assert.equal(cmp.verdict.cheaperByWeight, "30 lb Dry");
  assert.equal(cmp.verdict.cheaperByCalorie, "30 lb Dry");

  const bench = JSON.parse(res[5].result.content[0].text);
  assert.equal(bench.benchmarks["dry-dog"].medianPerLb, 4.0);
});
