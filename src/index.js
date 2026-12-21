#!/usr/bin/env node
import {
  BENCHMARKS,
  calculateUnitCost,
  compareTwoProducts,
  estimateMonthlyFeedingCost,
  listBenchmarks,
} from "./calculator.js";
import { searchFdaRecalls } from "./recalls.js";
import { analyzeIngredients } from "./ingredients.js";

const SERVER_INFO = {
  name: "petfoodhound-mcp",
  version: "1.0.0",
};

const FORMAT_ENUM = Object.keys(BENCHMARKS);

const TOOLS = [
  {
    name: "calculate_pet_food_unit_cost",
    description:
      "Calculate real $/lb, $/oz, and estimated $/1,000 kcal for any dog food, cat food, or cat litter package, and compare against US market medians.",
    inputSchema: {
      type: "object",
      properties: {
        priceUsd: { type: "number", description: "Total package or case price in USD." },
        weight: { type: "number", description: "Weight per bag, can, or container." },
        unit: {
          type: "string",
          enum: ["lb", "oz", "kg", "g"],
          default: "lb",
          description: "Weight unit.",
        },
        packCount: {
          type: "integer",
          minimum: 1,
          default: 1,
          description: "Number of bags or cans in the pack.",
        },
        format: {
          type: "string",
          enum: FORMAT_ENUM,
          default: "dry-dog",
          description: "Product format used for calorie density and US median benchmark.",
        },
        kcalPerLb: {
          type: "number",
          description: "Optional exact kcal/lb from the bag label to override format estimate.",
        },
      },
      required: ["priceUsd", "weight"],
    },
  },
  {
    name: "estimate_monthly_feeding_cost",
    description:
      "Estimate daily calories (veterinary RER formula), days per bag, daily cost, and 30-day feeding budget for a dog or cat.",
    inputSchema: {
      type: "object",
      properties: {
        petType: { type: "string", enum: ["dog", "cat"], default: "dog" },
        petWeightLb: { type: "number", description: "Pet body weight in pounds." },
        activity: {
          type: "string",
          enum: ["low", "normal", "active", "puppy_kitten"],
          default: "normal",
        },
        priceUsd: { type: "number", description: "Total bag or case price in USD." },
        bagWeight: { type: "number", description: "Weight per bag or can." },
        unit: { type: "string", enum: ["lb", "oz", "kg", "g"], default: "lb" },
        packCount: { type: "integer", minimum: 1, default: 1 },
        format: {
          type: "string",
          enum: FORMAT_ENUM.filter((k) => !k.endsWith("-litter")),
          default: "dry-dog",
        },
        kcalPerLb: { type: "number", description: "Optional exact kcal/lb from the label." },
      },
      required: ["petWeightLb", "priceUsd", "bagWeight"],
    },
  },
  {
    name: "compare_pet_food_products",
    description:
      "Compare two pet food or cat litter products side by side by $/lb and $/1,000 kcal to see which is cheaper by weight and by calories.",
    inputSchema: {
      type: "object",
      properties: {
        productA: {
          type: "object",
          properties: {
            name: { type: "string" },
            priceUsd: { type: "number" },
            weight: { type: "number" },
            unit: { type: "string", enum: ["lb", "oz", "kg", "g"], default: "lb" },
            packCount: { type: "integer", minimum: 1, default: 1 },
            format: { type: "string", enum: FORMAT_ENUM, default: "dry-dog" },
            kcalPerLb: { type: "number" },
          },
          required: ["priceUsd", "weight"],
        },
        productB: {
          type: "object",
          properties: {
            name: { type: "string" },
            priceUsd: { type: "number" },
            weight: { type: "number" },
            unit: { type: "string", enum: ["lb", "oz", "kg", "g"], default: "lb" },
            packCount: { type: "integer", minimum: 1, default: 1 },
            format: { type: "string", enum: FORMAT_ENUM, default: "dry-dog" },
            kcalPerLb: { type: "number" },
          },
          required: ["priceUsd", "weight"],
        },
      },
      required: ["productA", "productB"],
    },
  },
  {
    name: "lookup_us_pet_food_benchmarks",
    description:
      "Return US pet food and cat litter $/lb benchmark medians and minimums across 11 dry, wet, freeze-dried, air-dried, dehydrated, and litter formats.",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["all", "dog", "cat", "litter"],
          default: "all",
        },
      },
    },
  },
  {
    name: "check_fda_pet_food_recalls",
    description:
      "Search 54 official US FDA pet food recalls, market withdrawals, and safety advisories (2017-2026) by brand, pathogen/hazard (e.g., Salmonella, Listeria, Aflatoxin), pet type, or year.",
    inputSchema: {
      type: "object",
      properties: {
        brand: { type: "string", description: "Brand or manufacturer name (e.g., Purina, Victor, Sportmix)." },
        hazard: { type: "string", description: "Hazard or contaminant keyword (e.g., Salmonella, Listeria, Vitamin D)." },
        query: { type: "string", description: "General free-text search query across title and summary." },
        petType: {
          type: "string",
          enum: ["all", "dog", "cat"],
          default: "all",
          description: "Filter notices affecting dogs, cats, or all.",
        },
        year: { type: "integer", description: "Optional 4-digit year filter (2017-2026)." },
        limit: { type: "integer", minimum: 1, maximum: 54, default: 15 },
      },
    },
  },
  {
    name: "analyze_pet_food_ingredients",
    description:
      "Parse a raw pet food ingredient panel to identify top 5 primary ingredients, hidden poultry or grain allergens, legume/pulse ingredient splitting, and controversial additives (BHA, BHT, ethoxyquin, artificial dyes).",
    inputSchema: {
      type: "object",
      properties: {
        ingredientsText: {
          type: "string",
          description: "Raw comma-separated ingredient list copied from a dog or cat food label.",
        },
      },
      required: ["ingredientsText"],
    },
  },
];

function sendMessage(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function handleRequest(req) {
  const { id, method, params = {} } = req;

  if (method === "notifications/initialized") {
    return;
  }

  if (method === "initialize") {
    const clientProtocol =
      typeof params.protocolVersion === "string" ? params.protocolVersion : "2024-11-05";
    sendMessage({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: clientProtocol,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }

  if (method === "ping") {
    sendMessage({ jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "tools/list") {
    sendMessage({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    return;
  }

  if (method === "tools/call") {
    const { name, arguments: args = {} } = params;
    try {
      let data;
      if (name === "calculate_pet_food_unit_cost") {
        data = calculateUnitCost(args);
      } else if (name === "estimate_monthly_feeding_cost") {
        data = estimateMonthlyFeedingCost(args);
      } else if (name === "compare_pet_food_products") {
        data = compareTwoProducts(args);
      } else if (name === "lookup_us_pet_food_benchmarks") {
        data = listBenchmarks(args.category || "all");
      } else if (name === "check_fda_pet_food_recalls") {
        data = searchFdaRecalls(args);
      } else if (name === "analyze_pet_food_ingredients") {
        data = analyzeIngredients(args);
      } else {
        sendMessage({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` },
        });
        return;
      }

      sendMessage({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        },
      });
    } catch (err) {
      sendMessage({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
        },
      });
    }
    return;
  }

  if (id !== undefined) {
    sendMessage({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  while (true) {
    if (buffer.startsWith("Content-Length:")) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) break;
      const header = buffer.slice(0, headerEnd);
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) {
        buffer = buffer.slice(headerEnd + 4);
        continue;
      }
      const length = parseInt(match[1], 10);
      const bodyStart = headerEnd + 4;
      if (Buffer.byteLength(buffer.slice(bodyStart), "utf8") < length) break;
      const body = buffer.slice(bodyStart, bodyStart + length);
      buffer = buffer.slice(bodyStart + length);
      if (body.trim()) handleRequest(JSON.parse(body));
      continue;
    }

    const nl = buffer.indexOf("\n");
    if (nl === -1) break;
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    try {
      handleRequest(JSON.parse(line));
    } catch {
      sendMessage({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      });
    }
  }
});
