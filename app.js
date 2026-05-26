const defaults = {
  headCount: 5,
  targetWeight: 500,
  minimumDays: 30,
  mortalityRate: 0,
  dressingPercent: 55,
  boxedYieldPercent: 65,
  boxedBeefPrice: 31.33,
  transportPerHead: 50,
  processingPerHead: 1800,
  optionalCosts: 0,
  hayRollPrice: 80,
  hayRollWeight: 350,
  hayWastage: 5,
  hayIntake: 10,
  lickIntake: 2,
  barleyShare: 70,
  barleyPrice: 0.45,
  lupinPrice: 0.65,
  yearlingWeight: 300,
  yearlingPrice: 1800,
  yearlingAdg: 1,
  grownWeight: 500,
  grownPrice: 2500,
  grownAdg: 0.8,
};

const optionConfig = {
  yearling: {
    name: "Yearling steers",
    weightKey: "yearlingWeight",
    priceKey: "yearlingPrice",
    adgKey: "yearlingAdg",
  },
  grown: {
    name: "Grown steers",
    weightKey: "grownWeight",
    priceKey: "grownPrice",
    adgKey: "grownAdg",
  },
};

let state = { ...defaults };
let activeOption = null;
let optionTabTouched = false;

const currency = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat("en-AU", {
  maximumFractionDigits: 1,
});

function dollars(value) {
  return currency.format(value || 0);
}

function dollarsOrDash(value) {
  return Number.isFinite(value) ? dollars(value) : "n/a";
}

function kg(value) {
  return `${number.format(value || 0)} kg`;
}

function days(value) {
  return `${number.format(value || 0)} days`;
}

function percent(value) {
  return `${number.format((value || 0) * 100)}%`;
}

function readInputs() {
  document.querySelectorAll("[data-key]").forEach((input) => {
    const key = input.dataset.key;
    const value = Number(input.value);
    state[key] = Number.isFinite(value) ? value : defaults[key];
  });
}

function writeInputs() {
  document.querySelectorAll("[data-key]").forEach((input) => {
    input.value = state[input.dataset.key];
  });
}

function calculateOption(kind, overrides = {}) {
  const input = { ...state, ...overrides };
  const config = optionConfig[kind];
  const headCount = input.headCount;
  const startWeight = input[config.weightKey];
  const purchasePrice = input[config.priceKey];
  const adg = Math.max(input[config.adgKey], 0.01);
  const mortalityRate = input.mortalityRate / 100;
  const dressingRate = input.dressingPercent / 100;
  const boxedYieldRate = input.boxedYieldPercent / 100;
  const hayWastage = Math.min(input.hayWastage / 100, 0.95);
  const barleyShare = input.barleyShare / 100;
  const lupinShare = 1 - barleyShare;
  const weightGain = Math.max(0, input.targetWeight - startWeight);
  const daysOnProperty = Math.max(input.minimumDays, Math.ceil(weightGain / adg));
  const purchaseCost = headCount * purchasePrice;
  const transportCost = headCount * input.transportPerHead;
  const processingCost = headCount * input.processingPerHead;
  const hayRequired = headCount * daysOnProperty * input.hayIntake / (1 - hayWastage);
  const hayRolls = hayRequired / input.hayRollWeight;
  const hayCost = hayRolls * input.hayRollPrice;
  const lickRequired = headCount * daysOnProperty * input.lickIntake;
  const barleyRequired = lickRequired * barleyShare;
  const lupinRequired = lickRequired * lupinShare;
  const barleyCost = barleyRequired * input.barleyPrice;
  const lupinCost = lupinRequired * input.lupinPrice;
  const feedCost = hayCost + barleyCost + lupinCost;
  const totalCost = purchaseCost + transportCost + processingCost + feedCost + input.optionalCosts;
  const saleableHeadCount = headCount * (1 - mortalityRate);
  const carcassWeightPerHead = input.targetWeight * dressingRate;
  const boxedBeefKgPerHead = carcassWeightPerHead * boxedYieldRate;
  const totalBoxedBeefKg = saleableHeadCount * boxedBeefKgPerHead;
  const grossRevenue = totalBoxedBeefKg * input.boxedBeefPrice;
  const netProfit = grossRevenue - totalCost;
  const totalGain = headCount * weightGain;
  const revenuePerHead = saleableHeadCount ? grossRevenue / saleableHeadCount : 0;
  const profitBeforeOptionalCosts = grossRevenue - (totalCost - input.optionalCosts);

  return {
    name: config.name,
    headCount,
    startWeight,
    targetWeight: input.targetWeight,
    weightGain,
    adg,
    daysOnProperty,
    purchasePrice,
    purchaseCost,
    transportCost,
    processingCost,
    hayRequired,
    hayRolls,
    hayCost,
    lickRequired,
    barleyRequired,
    lupinRequired,
    barleyCost,
    lupinCost,
    feedCost,
    optionalCosts: input.optionalCosts,
    totalCost,
    saleableHeadCount,
    dressingRate,
    boxedYieldRate,
    boxedBeefPrice: input.boxedBeefPrice,
    carcassWeightPerHead,
    boxedBeefKgPerHead,
    totalBoxedBeefKg,
    revenuePerHead,
    grossRevenue,
    netProfit,
    profitBeforeOptionalCosts,
    profitPerHead: netProfit / headCount,
    profitMargin: grossRevenue ? netProfit / grossRevenue : 0,
    breakEvenRevenue: saleableHeadCount ? totalCost / saleableHeadCount : 0,
    totalGain,
    feedCostPerKgGain: totalGain ? feedCost / totalGain : null,
    totalCostPerKgGain: totalGain ? totalCost / totalGain : null,
    valueOfGainPerHead: revenuePerHead - purchasePrice,
    revenuePerBoxedKg: input.boxedBeefPrice,
    breakEvenBoxedPriceKg: totalBoxedBeefKg ? totalCost / totalBoxedBeefKg : 0,
  };
}

function renderOptionCards(results) {
  const best = results.yearling.netProfit >= results.grown.netProfit ? "yearling" : "grown";
  const html = Object.entries(results).map(([key, result]) => `
    <article class="option-card ${key === best ? "best" : ""}">
      <h3>${result.name}</h3>
      <div class="metric-stack">
        ${metric("Net profit", dollars(result.netProfit), "profit")}
        ${metric("Profit / head", dollars(result.profitPerHead), "profit")}
        ${metric("Margin", percent(result.profitMargin))}
        ${metric("Revenue / head", dollars(result.revenuePerHead))}
        ${metric("Boxed beef", `${kg(result.boxedBeefKgPerHead)}/head`)}
        ${metric("Days on property", days(result.daysOnProperty))}
        ${metric("Feed cost / kg gain", dollarsOrDash(result.feedCostPerKgGain))}
        ${metric("Break-even boxed price", `${dollars(result.breakEvenBoxedPriceKg)}/kg`)}
      </div>
    </article>
  `).join("");

  document.querySelector("#optionCards").innerHTML = html;
}

function metric(label, value, className = "") {
  const profitClass = className === "profit" && String(value).includes("-") ? " negative" : className === "profit" ? " positive" : "";
  return `<div class="metric"><span>${label}</span><strong class="${className}${profitClass}">${value}</strong></div>`;
}

function renderDecision(results) {
  const bestKey = results.yearling.netProfit >= results.grown.netProfit ? "yearling" : "grown";
  const gap = Math.abs(results.yearling.netProfit - results.grown.netProfit);
  document.querySelector("#bestOption").textContent = results[bestKey].name;
  document.querySelector("#profitAdvantage").textContent = `${dollars(gap)} better under current assumptions`;
  document.querySelector("#revenuePill").textContent = `${dollars(state.boxedBeefPrice)}/kg boxed beef`;
}

function renderCostBars(results) {
  document.querySelector("#costBars").innerHTML = Object.values(results).map((result) => {
    const parts = [
      ["Purchase", result.purchaseCost, "bar-purchase"],
      ["Feed", result.feedCost, "bar-feed"],
      ["Processing", result.processingCost, "bar-processing"],
      ["Other", result.transportCost + result.optionalCosts, "bar-other"],
    ];

    return `
      <section class="bar-set">
        <h3>${result.name}</h3>
        <div class="stacked-bar" aria-label="${result.name} total cost split">
          ${parts.map(([label, value, cls]) => `<span class="${cls}" title="${label}: ${dollars(value)}" style="width:${Math.max(0, value / result.totalCost * 100)}%"></span>`).join("")}
        </div>
        <div class="bar-legend">
          ${parts.map(([label, value]) => `<span>${label}: <strong>${dollars(value)}</strong></span>`).join("")}
        </div>
      </section>
    `;
  }).join("");
}

function costParts(result) {
  return [
    ["Purchase", result.purchaseCost, "bar-purchase"],
    ["Feed", result.feedCost, "bar-feed"],
    ["Processing", result.processingCost, "bar-processing"],
    ["Transport + optional", result.transportCost + result.optionalCosts, "bar-other"],
  ];
}

function singleCostBar(result) {
  return `
    <div class="detail-cost-bar" aria-label="${result.name} cost breakdown">
      ${costParts(result).map(([label, value, cls]) => `<span class="${cls}" title="${label}: ${dollars(value)}" style="width:${Math.max(0, value / result.totalCost * 100)}%"></span>`).join("")}
    </div>
    <div class="detail-cost-legend">
      ${costParts(result).map(([label, value]) => `<span>${label}<strong>${dollars(value)}</strong></span>`).join("")}
    </div>
  `;
}

function detailStat(label, value, tone = "") {
  return `
    <div class="detail-stat ${tone}">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `;
}

function detailRows(rows) {
  return rows.map(([label, value]) => `
    <div class="detail-row">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `).join("");
}

function renderOptionDetail(results) {
  if (!activeOption || !optionTabTouched) {
    activeOption = results.yearling.netProfit >= results.grown.netProfit ? "yearling" : "grown";
  }

  document.querySelectorAll("[data-option-tab]").forEach((button) => {
    const isActive = button.dataset.optionTab === activeOption;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  const result = results[activeOption];
  const otherKey = activeOption === "yearling" ? "grown" : "yearling";
  const other = results[otherKey];
  const profitGap = result.netProfit - other.netProfit;
  const profitTone = result.netProfit >= 0 ? "positive" : "negative";

  document.querySelector("#optionDetail").innerHTML = `
    <article class="option-detail">
      <div class="detail-summary">
        <div>
          <p class="eyebrow">Focused view</p>
          <h3>${result.name}</h3>
          <p class="detail-copy">
            ${result.name} need ${kg(result.weightGain)} of gain over ${days(result.daysOnProperty)} under the current assumptions.
            This option is ${dollars(Math.abs(profitGap))} ${profitGap >= 0 ? "ahead of" : "behind"} the other option.
          </p>
        </div>
        <div class="detail-stats">
          ${detailStat("Net profit", dollars(result.netProfit), profitTone)}
          ${detailStat("Profit / head", dollars(result.profitPerHead), profitTone)}
          ${detailStat("Margin", percent(result.profitMargin))}
          ${detailStat("Break-even boxed $/kg", dollars(result.breakEvenBoxedPriceKg))}
        </div>
      </div>

      <div class="detail-grid">
        <section class="detail-card">
          <h4>Financial breakdown</h4>
          ${detailRows([
            ["Gross revenue", dollars(result.grossRevenue)],
            ["Revenue / head", dollars(result.revenuePerHead)],
            ["Revenue / boxed kg", dollars(result.revenuePerBoxedKg)],
            ["Purchase cost", dollars(result.purchaseCost)],
            ["Transport cost", dollars(result.transportCost)],
            ["Processing cost", dollars(result.processingCost)],
            ["Feed cost", dollars(result.feedCost)],
            ["Optional costs", dollars(result.optionalCosts)],
            ["Total cost", dollars(result.totalCost)],
          ])}
        </section>

        <section class="detail-card">
          <h4>Operating stats</h4>
          ${detailRows([
            ["Head count", number.format(result.headCount)],
            ["Saleable head count", number.format(result.saleableHeadCount)],
            ["Start weight / head", kg(result.startWeight)],
            ["Target weight / head", kg(result.targetWeight)],
            ["Required gain / head", kg(result.weightGain)],
            ["Total kg gained", kg(result.totalGain)],
            ["Average daily gain", `${number.format(result.adg)} kg/day`],
            ["Days on property", days(result.daysOnProperty)],
            ["Feed cost / kg gain", dollarsOrDash(result.feedCostPerKgGain)],
            ["Total cost / kg gain", dollarsOrDash(result.totalCostPerKgGain)],
            ["Value of gain / head", dollars(result.valueOfGainPerHead)],
          ])}
        </section>

        <section class="detail-card">
          <h4>Yield, feed and lick mix</h4>
          ${detailRows([
            ["Carcass weight / head", kg(result.carcassWeightPerHead)],
            ["Boxed beef / head", kg(result.boxedBeefKgPerHead)],
            ["Total boxed beef", kg(result.totalBoxedBeefKg)],
            ["Break-even boxed $/kg", dollars(result.breakEvenBoxedPriceKg)],
            ["Hay required", kg(result.hayRequired)],
            ["Hay rolls required", number.format(result.hayRolls)],
            ["Hay cost", dollars(result.hayCost)],
            ["Lick mix required", kg(result.lickRequired)],
            ["Barley required", kg(result.barleyRequired)],
            ["Barley cost", dollars(result.barleyCost)],
            ["Lupins required", kg(result.lupinRequired)],
            ["Lupin cost", dollars(result.lupinCost)],
          ])}
        </section>

        <section class="detail-card detail-card-wide">
          <h4>Cost composition</h4>
          ${singleCostBar(result)}
        </section>
      </div>
    </article>
  `;
}

function renderModelTable(results) {
  const rows = [
    ["Head count", (r) => number.format(r.headCount)],
    ["Start weight / head", (r) => kg(r.startWeight)],
    ["Target finish weight / head", (r) => kg(r.targetWeight)],
    ["Weight gain required / head", (r) => kg(r.weightGain)],
    ["Average daily gain", (r) => `${number.format(r.adg)} kg/day`],
    ["Days on property", (r) => days(r.daysOnProperty)],
    ["Purchase price / head", (r) => dollars(r.purchasePrice)],
    ["Purchase cost", (r) => dollars(r.purchaseCost)],
    ["Transport cost", (r) => dollars(r.transportCost)],
    ["Processing cost", (r) => dollars(r.processingCost)],
    ["Hay required", (r) => kg(r.hayRequired)],
    ["Hay rolls required", (r) => number.format(r.hayRolls)],
    ["Hay cost", (r) => dollars(r.hayCost)],
    ["Lick mix required", (r) => kg(r.lickRequired)],
    ["Barley required", (r) => kg(r.barleyRequired)],
    ["Lupins required", (r) => kg(r.lupinRequired)],
    ["Barley cost", (r) => dollars(r.barleyCost)],
    ["Lupin cost", (r) => dollars(r.lupinCost)],
    ["Total feed cost", (r) => dollars(r.feedCost)],
    ["Optional extra costs", (r) => dollars(r.optionalCosts)],
    ["Total cost", (r) => dollars(r.totalCost)],
    ["Saleable head count", (r) => number.format(r.saleableHeadCount)],
    ["Carcass weight / head", (r) => kg(r.carcassWeightPerHead)],
    ["Boxed beef / head", (r) => kg(r.boxedBeefKgPerHead)],
    ["Total boxed beef", (r) => kg(r.totalBoxedBeefKg)],
    ["Revenue / head", (r) => dollars(r.revenuePerHead)],
    ["Revenue / boxed kg", (r) => dollars(r.revenuePerBoxedKg)],
    ["Gross revenue", (r) => dollars(r.grossRevenue)],
    ["Net profit", (r) => dollars(r.netProfit)],
    ["Profit / purchased head", (r) => dollars(r.profitPerHead)],
    ["Profit margin", (r) => percent(r.profitMargin)],
    ["Break-even revenue / saleable head", (r) => dollars(r.breakEvenRevenue)],
    ["Break-even boxed beef price / kg", (r) => dollars(r.breakEvenBoxedPriceKg)],
    ["Total kg gained", (r) => kg(r.totalGain)],
    ["Feed cost / kg gained", (r) => dollarsOrDash(r.feedCostPerKgGain)],
    ["Total cost / kg gained", (r) => dollarsOrDash(r.totalCostPerKgGain)],
    ["Value of gain / head", (r) => dollars(r.valueOfGainPerHead)],
  ];

  document.querySelector("#modelRows").innerHTML = rows.map(([label, formatter]) => `
    <tr>
      <td>${label}</td>
      <td>${formatter(results.yearling)}</td>
      <td>${formatter(results.grown)}</td>
    </tr>
  `).join("");
}

function renderSensitivity() {
  const tables = [
    {
      title: "Boxed beef price",
      label: "Price / kg",
      values: [24, 28, 32, 36, 40, 44],
      format: dollars,
      overrides: (value) => ({ boxedBeefPrice: value }),
    },
    {
      title: "Average daily gain",
      label: "Gain",
      values: [0.6, 0.8, 1.0, 1.2, 1.4, 1.6],
      format: (value) => `${number.format(value)} kg/day`,
      overrides: (value) => ({ yearlingAdg: value, grownAdg: value }),
    },
    {
      title: "Grain price multiplier",
      label: "Multiplier",
      values: [0.8, 1, 1.2, 1.5, 2],
      format: (value) => `${number.format(value)}x`,
      overrides: (value) => ({ barleyPrice: state.barleyPrice * value, lupinPrice: state.lupinPrice * value }),
    },
    {
      title: "Target finish weight",
      label: "Target",
      values: [500, 525, 550, 575, 600],
      format: kg,
      overrides: (value) => ({ targetWeight: value }),
    },
  ];

  document.querySelector("#sensitivityTables").innerHTML = tables.map((table) => {
    const body = table.values.map((value) => {
      const overrides = table.overrides(value);
      const yearling = calculateOption("yearling", overrides);
      const grown = calculateOption("grown", overrides);
      const best = yearling.netProfit >= grown.netProfit ? "Yearling" : "Grown";
      const cls = best === "Yearling" ? "status-yearling" : "status-grown";
      return `
        <tr>
          <td>${table.format(value)}</td>
          <td>${dollars(yearling.netProfit)}</td>
          <td>${dollars(grown.netProfit)}</td>
          <td class="${cls}">${best}</td>
        </tr>
      `;
    }).join("");

    return `
      <article class="sensitivity-card">
        <h3>${table.title}</h3>
        <table>
          <thead>
            <tr>
              <th>${table.label}</th>
              <th>Yearling</th>
              <th>Grown</th>
              <th>Best</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </article>
    `;
  }).join("");
}

function buildWarnings(results) {
  const warnings = [];

  for (const [key, result] of Object.entries(results)) {
    if (state.targetWeight <= result.startWeight) {
      warnings.push(`${result.name}: target weight is at or below the starting weight, so gain is zero and finishing time is driven by the minimum holding period.`);
    }

    if (result.daysOnProperty === state.minimumDays) {
      warnings.push(`${result.name}: days on property is only the minimum holding period; check whether this is long enough for finishing and processing readiness.`);
    }

    if (state.boxedBeefPrice < result.breakEvenBoxedPriceKg) {
      warnings.push(`${result.name}: boxed beef sale price is below break-even (${dollars(result.breakEvenBoxedPriceKg)}/kg).`);
    }

    if (result.profitBeforeOptionalCosts > 0 && result.netProfit < 0) {
      warnings.push(`${result.name}: profit is positive before optional costs but negative after optional costs.`);
    }
  }

  if (state.mortalityRate > 0) {
    warnings.push(`Mortality/loss is set to ${number.format(state.mortalityRate)}%, reducing saleable head count while purchase and feed costs remain in the model.`);
  }

  if (state.hayWastage > 15) {
    warnings.push(`Hay wastage is above 15%; feed handling and storage could materially change cost of gain.`);
  }

  if (state.dressingPercent < 50 || state.dressingPercent > 65) {
    warnings.push(`Dressing percentage is outside the placeholder practical range of 50-65%; confirm this with the processor.`);
  }

  if (state.boxedYieldPercent < 55 || state.boxedYieldPercent > 75) {
    warnings.push(`Boxed yield percentage is outside the placeholder practical range of 55-75%; confirm saleable boxed yield assumptions.`);
  }

  return warnings;
}

function renderWarnings(results) {
  const warnings = buildWarnings(results);
  const panel = document.querySelector("#warningPanel");

  if (!warnings.length) {
    panel.innerHTML = `
      <div class="warning-card ok">
        <p class="eyebrow">Validation</p>
        <strong>No model warnings under current assumptions.</strong>
      </div>
    `;
    return;
  }

  panel.innerHTML = `
    <div class="warning-card">
      <p class="eyebrow">Validation warnings</p>
      <ul>
        ${warnings.map((warning) => `<li>${warning}</li>`).join("")}
      </ul>
    </div>
  `;
}

const scenarioConfigs = [
  {
    name: "Base",
    note: "Current assumptions",
    overrides: () => ({}),
  },
  {
    name: "Conservative",
    note: "Lower revenue, yield and gain; higher feed costs",
    overrides: () => ({
      boxedBeefPrice: state.boxedBeefPrice * 0.9,
      dressingPercent: Math.max(1, state.dressingPercent - 3),
      boxedYieldPercent: Math.max(1, state.boxedYieldPercent - 5),
      yearlingAdg: state.yearlingAdg * 0.85,
      grownAdg: state.grownAdg * 0.85,
      hayRollPrice: state.hayRollPrice * 1.15,
      barleyPrice: state.barleyPrice * 1.15,
      lupinPrice: state.lupinPrice * 1.15,
    }),
  },
  {
    name: "Optimistic",
    note: "Higher revenue, yield and gain; lower feed costs",
    overrides: () => ({
      boxedBeefPrice: state.boxedBeefPrice * 1.1,
      dressingPercent: Math.min(100, state.dressingPercent + 2),
      boxedYieldPercent: Math.min(100, state.boxedYieldPercent + 3),
      yearlingAdg: state.yearlingAdg * 1.1,
      grownAdg: state.grownAdg * 1.1,
      hayRollPrice: state.hayRollPrice * 0.9,
      barleyPrice: state.barleyPrice * 0.9,
      lupinPrice: state.lupinPrice * 0.9,
    }),
  },
];

function renderScenarios() {
  const scenarios = scenarioConfigs.map((scenario) => {
    const overrides = scenario.overrides();
    const yearling = calculateOption("yearling", overrides);
    const grown = calculateOption("grown", overrides);
    const best = yearling.netProfit >= grown.netProfit ? "Yearling" : "Grown";
    const profitDifference = yearling.netProfit - grown.netProfit;

    return {
      ...scenario,
      yearling,
      grown,
      best,
      bestClass: best === "Yearling" ? "status-yearling" : "status-grown",
      differenceClass: profitDifference >= 0 ? "status-yearling" : "status-grown",
      profitDifference,
    };
  });

  const rows = [
    ["Yearling profit", (s) => dollars(s.yearling.netProfit), (s) => s.best === "Yearling" ? "winner-cell" : ""],
    ["Grown profit", (s) => dollars(s.grown.netProfit), (s) => s.best === "Grown" ? "winner-cell" : ""],
    ["Profit difference", (s) => dollars(s.profitDifference), (s) => `difference-cell ${s.differenceClass}`],
    ["Yearling margin", (s) => percent(s.yearling.profitMargin)],
    ["Grown margin", (s) => percent(s.grown.profitMargin)],
    ["Yearling break-even boxed $/kg", (s) => dollars(s.yearling.breakEvenBoxedPriceKg)],
    ["Grown break-even boxed $/kg", (s) => dollars(s.grown.breakEvenBoxedPriceKg)],
    ["Yearling days held", (s) => days(s.yearling.daysOnProperty)],
    ["Grown days held", (s) => days(s.grown.daysOnProperty)],
    ["Winning option", (s) => s.best, (s) => s.bestClass],
  ];

  document.querySelector("#scenarioTables").innerHTML = `
    <div class="scenario-summary">
      ${scenarios.map((scenario) => `
        <article class="scenario-summary-card">
          <span>${scenario.name}</span>
          <strong class="${scenario.bestClass}">${scenario.best}</strong>
          <em class="${scenario.differenceClass}">${dollars(Math.abs(scenario.profitDifference))} advantage</em>
          <small>${scenario.note}</small>
        </article>
      `).join("")}
    </div>

    <div class="scenario-matrix-wrap">
      <table class="scenario-matrix">
        <thead>
          <tr>
            <th>Metric</th>
            ${scenarios.map((scenario) => `<th>${scenario.name}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${rows.map(([label, formatter, className]) => `
            <tr>
              <td>${label}</td>
              ${scenarios.map((scenario) => `<td class="${className ? className(scenario) : ""}">${formatter(scenario)}</td>`).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function render() {
  const results = {
    yearling: calculateOption("yearling"),
    grown: calculateOption("grown"),
  };

  renderDecision(results);
  renderWarnings(results);
  renderOptionCards(results);
  renderCostBars(results);
  renderOptionDetail(results);
  renderModelTable(results);
  renderScenarios();
  renderSensitivity();
}

document.querySelectorAll("[data-key]").forEach((input) => {
  input.addEventListener("input", () => {
    readInputs();
    render();
  });
});

document.querySelectorAll("[data-option-tab]").forEach((button) => {
  button.addEventListener("click", () => {
    activeOption = button.dataset.optionTab;
    optionTabTouched = true;
    render();
  });
});

document.querySelector("#resetButton").addEventListener("click", () => {
  state = { ...defaults };
  activeOption = null;
  optionTabTouched = false;
  writeInputs();
  render();
});

writeInputs();
render();
