export const BENCHMARKS = {
  "dry-dog": {
    label: "US Dry Dog Kibble",
    skusTracked: 598,
    minPerLb: 0.56,
    medianPerLb: 4.0,
    estKcalPerLb: 1650,
    liveUrl: "https://petfoodhound.com/dog-food",
  },
  "wet-dog": {
    label: "US Wet / Canned Dog Food",
    skusTracked: 106,
    minPerLb: 3.88,
    medianPerLb: 6.46,
    estKcalPerLb: 460,
    liveUrl: "https://petfoodhound.com/dog-food",
  },
  "freeze-dried-dog": {
    label: "US Freeze-Dried Raw Dog Food",
    skusTracked: 63,
    minPerLb: 23.99,
    medianPerLb: 42.23,
    estKcalPerLb: 2100,
    liveUrl: "https://petfoodhound.com/freeze-dried-dog-food",
  },
  "air-dried-dog": {
    label: "US Air-Dried Dog Food",
    skusTracked: 33,
    minPerLb: 18.0,
    medianPerLb: 27.5,
    estKcalPerLb: 2000,
    liveUrl: "https://petfoodhound.com/dog-food",
  },
  "dehydrated-dog": {
    label: "US Dehydrated Dog Food",
    skusTracked: 27,
    minPerLb: 8.0,
    medianPerLb: 12.86,
    estKcalPerLb: 1850,
    liveUrl: "https://petfoodhound.com/dog-food",
  },
  "dry-cat": {
    label: "US Dry Cat Kibble",
    skusTracked: 234,
    minPerLb: 1.0,
    medianPerLb: 5.0,
    estKcalPerLb: 1650,
    liveUrl: "https://petfoodhound.com/cat-food",
  },
  "wet-cat": {
    label: "US Wet / Canned Cat Food",
    skusTracked: 179,
    minPerLb: 1.82,
    medianPerLb: 10.54,
    estKcalPerLb: 460,
    liveUrl: "https://petfoodhound.com/cat-food",
  },
  "freeze-dried-cat": {
    label: "US Freeze-Dried Raw Cat Food",
    skusTracked: 34,
    minPerLb: 39.99,
    medianPerLb: 46.45,
    estKcalPerLb: 2100,
    liveUrl: "https://petfoodhound.com/cat-food",
  },
  "clumping-litter": {
    label: "US Clumping Cat Litter",
    skusTracked: 83,
    minPerLb: 0.43,
    medianPerLb: 1.5,
    estKcalPerLb: 0,
    liveUrl: "https://petfoodhound.com/cat-litter",
  },
  "non-clumping-litter": {
    label: "US Non-Clumping Cat Litter",
    skusTracked: 6,
    minPerLb: 0.32,
    medianPerLb: 1.68,
    estKcalPerLb: 0,
    liveUrl: "https://petfoodhound.com/cat-litter",
  },
  "pine-wood-litter": {
    label: "US Pine / Wood Cat Litter",
    skusTracked: 9,
    minPerLb: 0.57,
    medianPerLb: 1.74,
    estKcalPerLb: 0,
    liveUrl: "https://petfoodhound.com/cat-litter",
  },
};

const ACTIVITY_MULTIPLIERS = {
  low: { dog: 1.4, cat: 1.15 },
  normal: { dog: 1.6, cat: 1.25 },
  active: { dog: 2.0, cat: 1.45 },
  puppy_kitten: { dog: 2.4, cat: 2.0 },
};

function round(n, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

export function toPounds(weight, unit = "lb", packCount = 1) {
  if (!Number.isFinite(weight) || weight <= 0) {
    throw new Error("weight must be a positive number");
  }
  if (!Number.isFinite(packCount) || packCount < 1) {
    throw new Error("packCount must be >= 1");
  }
  const total = weight * packCount;
  switch (unit) {
    case "lb":
      return total;
    case "oz":
      return total / 16;
    case "kg":
      return total * 2.2046226218;
    case "g":
      return total / 453.59237;
    default:
      throw new Error(`Unsupported unit "${unit}". Use lb, oz, kg, or g.`);
  }
}

export function calculateUnitCost({
  priceUsd,
  weight,
  unit = "lb",
  packCount = 1,
  format = "dry-dog",
  kcalPerLb,
}) {
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) {
    throw new Error("priceUsd must be a positive number");
  }
  const bench = BENCHMARKS[format];
  if (!bench) {
    throw new Error(
      `Unknown format "${format}". Valid formats: ${Object.keys(BENCHMARKS).join(", ")}`
    );
  }

  const netWeightLb = toPounds(weight, unit, packCount);
  const netWeightOz = netWeightLb * 16;
  const pricePerLb = priceUsd / netWeightLb;
  const pricePerOz = priceUsd / netWeightOz;
  const effectiveKcalPerLb =
    Number.isFinite(kcalPerLb) && kcalPerLb > 0 ? kcalPerLb : bench.estKcalPerLb;
  const pricePer1000Kcal =
    effectiveKcalPerLb > 0 ? (pricePerLb / effectiveKcalPerLb) * 1000 : null;

  const diffVsMedianPct = Math.round(
    ((pricePerLb - bench.medianPerLb) / bench.medianPerLb) * 100
  );

  let marketAssessment;
  if (diffVsMedianPct <= -15) {
    marketAssessment = `${Math.abs(diffVsMedianPct)}% below ${bench.label} median ($${bench.medianPerLb.toFixed(2)}/lb) — Strong value`;
  } else if (diffVsMedianPct < 0) {
    marketAssessment = `${Math.abs(diffVsMedianPct)}% below ${bench.label} median ($${bench.medianPerLb.toFixed(2)}/lb)`;
  } else if (diffVsMedianPct === 0) {
    marketAssessment = `Right at ${bench.label} median ($${bench.medianPerLb.toFixed(2)}/lb)`;
  } else {
    marketAssessment = `${diffVsMedianPct}% above ${bench.label} median ($${bench.medianPerLb.toFixed(2)}/lb)`;
  }

  return {
    format,
    categoryLabel: bench.label,
    netWeightLb: round(netWeightLb, 2),
    netWeightOz: round(netWeightOz, 1),
    pricePerLb: round(pricePerLb, 2),
    pricePerOz: round(pricePerOz, 3),
    pricePer1000Kcal: pricePer1000Kcal !== null ? round(pricePer1000Kcal, 2) : null,
    kcalPerLbUsed: effectiveKcalPerLb || null,
    benchmarkMedianPerLb: bench.medianPerLb,
    benchmarkMinPerLb: bench.minPerLb,
    diffVsMedianPct,
    marketAssessment,
    livePricesUrl: bench.liveUrl,
  };
}

export function estimateMonthlyFeedingCost({
  petType = "dog",
  petWeightLb,
  activity = "normal",
  priceUsd,
  bagWeight,
  unit = "lb",
  packCount = 1,
  format = "dry-dog",
  kcalPerLb,
}) {
  if (petType !== "dog" && petType !== "cat") {
    throw new Error("petType must be \"dog\" or \"cat\"");
  }
  if (!Number.isFinite(petWeightLb) || petWeightLb <= 0) {
    throw new Error("petWeightLb must be a positive number");
  }
  const actMap = ACTIVITY_MULTIPLIERS[activity];
  if (!actMap) {
    throw new Error(
      `Unknown activity "${activity}". Valid options: ${Object.keys(ACTIVITY_MULTIPLIERS).join(", ")}`
    );
  }

  const unitRes = calculateUnitCost({
    priceUsd,
    weight: bagWeight,
    unit,
    packCount,
    format,
    kcalPerLb,
  });

  if (!unitRes.kcalPerLbUsed) {
    throw new Error("Monthly feeding cost applies to food formats, not cat litter.");
  }

  const weightKg = petWeightLb * 0.45359237;
  const rer = 70 * Math.pow(weightKg, 0.75);
  const dailyKcal = Math.round(rer * actMap[petType]);
  const lbsPerDay = dailyKcal / unitRes.kcalPerLbUsed;
  const dailyCostUsd = lbsPerDay * unitRes.pricePerLb;
  const monthlyCostUsd = dailyCostUsd * 30;
  const daysPerPackage = unitRes.netWeightLb / lbsPerDay;

  return {
    petType,
    petWeightLb,
    activity,
    dailyKcal,
    lbsPerDay: round(lbsPerDay, 3),
    dailyCostUsd: round(dailyCostUsd, 2),
    monthlyCostUsd: round(monthlyCostUsd, 2),
    daysPerPackage: Math.round(daysPerPackage),
    unitCost: {
      pricePerLb: unitRes.pricePerLb,
      pricePer1000Kcal: unitRes.pricePer1000Kcal,
      netWeightLb: unitRes.netWeightLb,
    },
    calculatorUrl: "https://petfoodhound.com/calculator",
  };
}

export function compareTwoProducts({ productA, productB }) {
  const a = calculateUnitCost(productA);
  const b = calculateUnitCost(productB);
  const nameA = productA.name || "Product A";
  const nameB = productB.name || "Product B";

  let cheaperByWeight = "Tie";
  let weightSavingsPct = 0;
  if (a.pricePerLb < b.pricePerLb) {
    cheaperByWeight = nameA;
    weightSavingsPct = Math.round(((b.pricePerLb - a.pricePerLb) / b.pricePerLb) * 100);
  } else if (b.pricePerLb < a.pricePerLb) {
    cheaperByWeight = nameB;
    weightSavingsPct = Math.round(((a.pricePerLb - b.pricePerLb) / a.pricePerLb) * 100);
  }

  let cheaperByCalorie = null;
  let calorieSavingsPct = null;
  if (a.pricePer1000Kcal !== null && b.pricePer1000Kcal !== null) {
    if (a.pricePer1000Kcal < b.pricePer1000Kcal) {
      cheaperByCalorie = nameA;
      calorieSavingsPct = Math.round(
        ((b.pricePer1000Kcal - a.pricePer1000Kcal) / b.pricePer1000Kcal) * 100
      );
    } else if (b.pricePer1000Kcal < a.pricePer1000Kcal) {
      cheaperByCalorie = nameB;
      calorieSavingsPct = Math.round(
        ((a.pricePer1000Kcal - b.pricePer1000Kcal) / a.pricePer1000Kcal) * 100
      );
    } else {
      cheaperByCalorie = "Tie";
      calorieSavingsPct = 0;
    }
  }

  return {
    productA: { name: nameA, ...a },
    productB: { name: nameB, ...b },
    verdict: {
      cheaperByWeight,
      weightSavingsPct,
      cheaperByCalorie,
      calorieSavingsPct,
    },
  };
}

export function listBenchmarks(category = "all") {
  const entries = Object.entries(BENCHMARKS).filter(([key]) => {
    if (category === "all") return true;
    if (category === "dog") return key.endsWith("-dog");
    if (category === "cat") return key.endsWith("-cat");
    if (category === "litter") return key.endsWith("-litter");
    return key === category;
  });

  return {
    snapshotNote:
      "US market benchmarks derived from 1,568 tracked listings across 83 brands on PetFoodHound.",
    liveDatabaseUrl: "https://petfoodhound.com",
    recallTrackerUrl: "https://petfoodhound.com/dog-food-recalls",
    benchmarks: Object.fromEntries(entries),
  };
}
