/**
 * Offline pet food ingredient list parser and allergen / additive scanner.
 * Handles nested parentheses in guaranteed vitamin/preservative sub-clauses.
 */

const POULTRY_PATTERNS = [
  { label: "Chicken / Chicken Meal", re: /\bchicken(?:\s+meal|\s+by-product|\s+liver|\s+heart|\s+broth)?\b/i },
  { label: "Chicken Fat", re: /\bchicken\s+fat\b/i },
  { label: "Turkey", re: /\bturkey(?:\s+meal|\s+broth|\s+liver)?\b/i },
  { label: "Duck", re: /\bduck(?:\s+meal|\s+fat)?\b/i },
  { label: "Generic Poultry (unspecified species)", re: /\bpoultry(?:\s+meal|\s+fat|\s+by-product)?\b/i },
];

const AMBIGUOUS_ANIMAL_PATTERNS = [
  {
    label: "Generic Animal Fat / Digest (species not disclosed; may contain poultry)",
    re: /\b(?:animal\s+fat|animal\s+digest|meat\s+and\s+bone\s+meal|meat\s+by-products?)\b/i,
  },
];

const TRUE_GRAIN_PATTERNS = [
  { label: "Rice", re: /\b(?:brown\s+rice|white\s+rice|brewers\s+rice|rice\s+flour|rice\s+bran|rice)\b/i },
  { label: "Corn", re: /\b(?:whole\s+grain\s+corn|ground\s+corn|corn\s+gluten\s+meal|corn\s+meal|corn)\b/i },
  { label: "Wheat", re: /\b(?:whole\s+wheat|wheat\s+flour|wheat\s+gluten|wheat\s+middlings|wheat)\b/i },
  { label: "Barley", re: /\b(?:pearled\s+barley|cracked\s+barley|barley)\b/i },
  { label: "Oats / Oatmeal", re: /\b(?:oatmeal|oat\s+groats|whole\s+oats|oats)\b/i },
  { label: "Sorghum / Millet / Rye", re: /\b(?:sorghum|milo|millet|rye|spelt)\b/i },
];

const LEGUME_PULSE_RE =
  /\b(?:peas?|pea\s+protein|pea\s+starch|pea\s+fiber|red\s+lentils?|green\s+lentils?|lentils?|chickpeas?|garbanzo|navy\s+beans?|fava\s+beans?)\b/i;

const RED_FLAG_ADDITIVES = [
  {
    flag: "BHA / BHT (synthetic antioxidant preservatives)",
    severity: "high",
    re: /\b(?:bha|bht|butylated\s+hydroxyanisole|butylated\s+hydroxytoluene)\b/i,
  },
  {
    flag: "Ethoxyquin (synthetic preservative)",
    severity: "high",
    re: /\bethoxyquin\b/i,
  },
  {
    flag: "Propylene Glycol (humectant; prohibited by FDA in cat food)",
    severity: "high",
    re: /\bpropylene\s+glycol\b/i,
  },
  {
    flag: "Artificial FD&C Dyes (Red 40, Yellow 5/6, Blue 2)",
    severity: "medium",
    re: /\b(?:red\s*#?\s*40|yellow\s*#?\s*5|yellow\s*#?\s*6|blue\s*#?\s*2|blue\s*#?\s*1|caramel\s+color|titanium\s+dioxide)\b/i,
  },
  {
    flag: "Menadione (synthetic vitamin K3 precursor)",
    severity: "medium",
    re: /\bmenadione\b/i,
  },
  {
    flag: "Carrageenan (thickener; sometimes avoided for GI sensitivity)",
    severity: "low",
    re: /\bcarrageenan\b/i,
  },
  {
    flag: "Added Sugars / Corn Syrup",
    severity: "medium",
    re: /\b(?:corn\s+syrup|cane\s+sugar|sucrose|fructose|cane\s+molasses)\b/i,
  },
];

const NAMED_ANIMAL_FIRST_RE =
  /\b(?:chicken|turkey|duck|beef|lamb|salmon|trout|whitefish|cod|pollock|herring|mackerel|tuna|venison|bison|rabbit|pork|boar|goat|kangaroo|quail|pheasant|eggs?)\b/i;

/**
 * Split a raw AAFCO ingredient panel on top-level commas/semicolons
 * without breaking inside nested parentheses or brackets.
 */
export function splitIngredients(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new Error("ingredientsText must be a non-empty string.");
  }

  const cleaned = rawText
    .replace(/^ingredients\s*:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();

  const items = [];
  let current = "";
  let depth = 0;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === "(" || ch === "[") {
      depth += 1;
      current += ch;
    } else if (ch === ")" || ch === "]") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if ((ch === "," || ch === ";") && depth === 0) {
      const token = current.replace(/\.+$/, "").trim();
      if (token) items.push(token);
      current = "";
    } else {
      current += ch;
    }
  }

  const tail = current.replace(/\.+$/, "").trim();
  if (tail) items.push(tail);
  return items;
}

/**
 * Analyze an ingredient list for primary protein positioning, poultry/grain
 * allergens, pulse-splitting indicators, and controversial additives.
 */
export function analyzeIngredients({ ingredientsText }) {
  const items = splitIngredients(ingredientsText);
  const topFive = items.slice(0, 5);
  const firstIngredient = items[0] || null;
  const firstIsNamedAnimalProtein = firstIngredient
    ? NAMED_ANIMAL_FIRST_RE.test(firstIngredient) && !/\b(?:flavor|broth)\b/i.test(firstIngredient)
    : false;

  const detectedPoultry = [];
  for (const rule of POULTRY_PATTERNS) {
    const hits = items.filter((item) => rule.re.test(item));
    if (hits.length > 0) {
      detectedPoultry.push({ type: rule.label, matchedIngredients: hits });
    }
  }

  const ambiguousAnimalIngredients = [];
  for (const rule of AMBIGUOUS_ANIMAL_PATTERNS) {
    const hits = items.filter((item) => rule.re.test(item));
    if (hits.length > 0) {
      ambiguousAnimalIngredients.push({ type: rule.label, matchedIngredients: hits });
    }
  }

  const detectedGrains = [];
  for (const rule of TRUE_GRAIN_PATTERNS) {
    const hits = items.filter((item) => rule.re.test(item));
    if (hits.length > 0) {
      detectedGrains.push({ grain: rule.label, matchedIngredients: hits });
    }
  }

  const topTen = items.slice(0, 10);
  const pulseHitsTopTen = topTen.filter((item) => LEGUME_PULSE_RE.test(item));
  const ingredientSplittingSuspected = pulseHitsTopTen.length >= 2;

  const additiveFlags = [];
  for (const rule of RED_FLAG_ADDITIVES) {
    const hits = items.filter((item) => rule.re.test(item));
    if (hits.length > 0) {
      additiveFlags.push({
        flag: rule.flag,
        severity: rule.severity,
        matchedIngredients: hits,
      });
    }
  }

  const containsPoultry = detectedPoultry.length > 0;
  const strictlyPoultryFree = !containsPoultry && ambiguousAnimalIngredients.length === 0;
  const grainFree = detectedGrains.length === 0;

  return {
    totalIngredientsParsed: items.length,
    firstIngredient,
    firstIsNamedAnimalProtein,
    topFiveIngredients: topFive,
    allergenSummary: {
      grainFree,
      detectedGrains,
      containsPoultry,
      strictlyPoultryFree,
      detectedPoultry,
      ambiguousAnimalIngredients,
    },
    formulationNotes: {
      pulseIngredientsInTop10: pulseHitsTopTen,
      ingredientSplittingSuspected,
    },
    additiveFlags,
    disclaimer:
      "Automated label parsing for educational comparison only—not veterinary nutrition advice. Verify exact bag labels for severe food allergies.",
  };
}
