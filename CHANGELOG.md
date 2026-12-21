# Changelog

## [1.0.0] - 2026-12-21

### Added
- Zero-dependency Node.js stdio MCP server implementing JSON-RPC 2.0 (`initialize`, `ping`, `tools/list`, `tools/call`).
- Four tools: `calculate_pet_food_unit_cost`, `estimate_monthly_feeding_cost`, `compare_pet_food_products`, and `lookup_us_pet_food_benchmarks`.
- US market price-per-pound benchmark medians across 11 dog food, cat food, and cat litter formats.
- End-to-end stdio smoke tests via `node --test`.
