# PetFoodHound MCP Server

A zero-dependency **Model Context Protocol (MCP)** server for calculating true US pet food and cat litter unit costs (`$/lb`, `$/oz`, `$/1,000 kcal`), estimating 30-day feeding budgets via veterinary RER math, searching official US FDA pet food recalls (2017–2026), and parsing ingredient labels for allergens and additives.

Built by [PetFoodHound](https://petfoodhound.com) — runs 100% locally over `stdio` with Node.js 18+ and zero external dependencies.

## Tools (6)

| Tool | Description |
| :--- | :--- |
| `calculate_pet_food_unit_cost` | Converts any bag, can, or multi-pack (`lb`, `oz`, `kg`, `g`) into `$/lb`, `$/oz`, and `$/1,000 kcal`, and compares it against US market medians. |
| `estimate_monthly_feeding_cost` | Uses the veterinary RER formula (`70 * kg^0.75 * activity`) to estimate daily calories, days per bag, daily cost, and 30-day feeding budget. |
| `compare_pet_food_products` | Compares two products head-to-head by both weight (`$/lb`) and calorie cost (`$/1,000 kcal`). |
| `lookup_us_pet_food_benchmarks` | Returns US price-per-pound medians and minimums across 11 dry, wet, freeze-dried, air-dried, dehydrated, and cat litter formats. |
| `check_fda_pet_food_recalls` | Searches an embedded snapshot of 54 official US FDA pet food recalls and advisories (2017–2026) by brand, pathogen/hazard, pet type, or year. |
| `analyze_pet_food_ingredients` | Bracket-aware ingredient parser that identifies top 5 ingredients, hidden poultry/grain allergens, legume splitting, and synthetic additives (`BHA`, `BHT`, `ethoxyquin`, FD&C dyes). |

## Quick Start

Requires **Node.js 18+** (no `npm install` needed).

```bash
git clone https://github.com/nateshipley/petfoodhound-mcp.git
cd petfoodhound-mcp
npm test
```

### Claude Desktop / Cursor Configuration

Add this to your MCP client config (`claude_desktop_config.json` or `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "petfoodhound": {
      "command": "node",
      "args": ["/absolute/path/to/petfoodhound-mcp/src/index.js"]
    }
  }
}
```

## Example Prompts

- *"Compare a 30 lb dry dog food bag at $54.99 vs a 24-pack of 13 oz cans at $58.00 — which is cheaper per 1,000 kcal?"*
- *"Estimate the 30-day feeding cost for a 55 lb active dog eating a 28 lb bag of kibble costing $68."*
- *"Check if Victor or Sportmix had any FDA recalls for Salmonella or Aflatoxin."*
- *"Analyze this dog food ingredient list for hidden poultry derivatives, pulse splitting, or synthetic preservatives: ..."*

## License

MIT
