import fs from "node:fs/promises";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const workbook = Workbook.create();
const dashboard = workbook.worksheets.add("Dashboard");
const assumptions = workbook.worksheets.add("Assumptions");
const model = workbook.worksheets.add("Model");
const sensitivity = workbook.worksheets.add("Sensitivity");

function setValues(sheet, range, values) {
  sheet.getRange(range).values = values;
}

function setFormulas(sheet, range, formulas) {
  sheet.getRange(range).formulas = formulas;
}

function fmt(range, options = {}) {
  const r = range;
  if (options.bold !== undefined) r.format.font.bold = options.bold;
  if (options.size) r.format.font.size = options.size;
  if (options.color) r.format.font.color = options.color;
  if (options.fill) r.format.fill.color = options.fill;
  if (options.align) r.format.horizontalAlignment = options.align;
  if (options.valign) r.format.verticalAlignment = options.valign;
  if (options.wrap !== undefined) r.format.wrapText = options.wrap;
  if (options.numberFormat) r.numberFormat = options.numberFormat;
}

function widths(sheet, cols) {
  for (const [col, width] of Object.entries(cols)) {
    sheet.getRange(`${col}:${col}`).format.columnWidth = width;
  }
}

const navy = "#17324D";
const teal = "#227C70";
const softTeal = "#DFF2EE";
const softBlue = "#EAF1F8";
const light = "#F7F9FB";
const amber = "#FFF3CD";
const green = "#E7F5E8";
const red = "#FDECEC";
const border = "#D9E2EC";

// Assumptions
setValues(assumptions, "A1:F1", [["Cattle Box Profitability Assumptions", null, null, null, null, null]]);
setValues(assumptions, "A3:C20", [
  ["Batch & commercial inputs", "Value", "Unit / note"],
  ["Head count", 5, "steers"],
  ["Target finish weight", 575, "kg liveweight"],
  ["Minimum holding period", 30, "days"],
  ["Transport fee", 50, "$ / head"],
  ["Processing fee", 1900, "$ / head"],
  ["Gross revenue", 4400, "$ / processed steer"],
  ["Mortality / loss rate", 0, "% of purchased head"],
  ["Hay roll price", 85, "$ / roll"],
  ["Hay roll weight", 350, "kg / roll"],
  ["Hay wastage", 0.1, "% of hay fed"],
  ["Hay intake", 10, "kg / head / day"],
  ["Lick mix intake", 2, "kg / head / day"],
  ["Barley share", 0.7, "% of lick mix"],
  ["Lupin share", 0.3, "% of lick mix"],
  ["Cracked barley price", 0.45, "$ / kg - placeholder"],
  ["Crushed lupin price", 0.65, "$ / kg - placeholder"],
  ["Optional extra costs", null, "Entered below as batch costs"],
]);

setValues(assumptions, "E3:H6", [
  ["Purchase options", "Start weight", "Purchase price", "Average daily gain"],
  ["Yearling steers", 300, 1900, 1.0],
  ["Grown steers", 500, 2600, 0.8],
  ["Unit", "kg / head", "$ / head", "kg / head / day"],
]);

setValues(assumptions, "A23:C31", [
  ["Optional batch cost", "Value", "Note"],
  ["Vet / animal health", 0, "Editable"],
  ["Labour", 0, "Editable"],
  ["Packaging", 0, "Editable"],
  ["Freezer / cold storage", 0, "Editable"],
  ["Marketing / selling fees", 0, "Editable"],
  ["Utilities", 0, "Editable"],
  ["Finance / interest", 0, "Editable"],
  ["Miscellaneous", 0, "Editable"],
]);

setValues(assumptions, "E9:H18", [
  ["Notes and factors to validate", null, null, null],
  ["Actual bale weight and hay wastage can materially change feed cost.", null, null, null],
  ["Growth rate depends on pasture, hay quality, genetics, season, health, and stress.", null, null, null],
  ["Revenue is fixed at $4,400/head here; add boxed kg and sale price/kg later if needed.", null, null, null],
  ["Processing fee is treated as a cost after purchase and feed.", null, null, null],
  ["Optional rows let you move from a core model to a more commercial model.", null, null, null],
  ["Sensitivity sheet tests revenue, growth, grain price, and target weight changes.", null, null, null],
  ["Barley and lupin prices are placeholders until supplier prices are entered.", null, null, null],
  ["Loss rate reduces saleable head count but keeps purchase/feed costs in the model.", null, null, null],
  ["All yellow cells are intended editable inputs.", null, null, null],
]);

// Model
setValues(model, "A1:C1", [["Detailed Profit Model", null, null]]);
setValues(model, "A3:C33", [
  ["Metric", "Yearling steers", "Grown steers"],
  ["Option", "Yearling steers", "Grown steers"],
  ["Head count", null, null],
  ["Start weight / head", null, null],
  ["Target finish weight / head", null, null],
  ["Weight gain required / head", null, null],
  ["Average daily gain", null, null],
  ["Days on property", null, null],
  ["Purchase price / head", null, null],
  ["Purchase cost", null, null],
  ["Transport cost", null, null],
  ["Processing cost", null, null],
  ["Hay required", null, null],
  ["Hay rolls required", null, null],
  ["Hay cost", null, null],
  ["Lick mix required", null, null],
  ["Barley required", null, null],
  ["Lupins required", null, null],
  ["Barley cost", null, null],
  ["Lupin cost", null, null],
  ["Total feed cost", null, null],
  ["Optional extra costs", null, null],
  ["Total cost", null, null],
  ["Saleable head count", null, null],
  ["Gross revenue", null, null],
  ["Net profit", null, null],
  ["Profit / purchased head", null, null],
  ["Profit margin", null, null],
  ["Break-even revenue / saleable head", null, null],
  ["Profit difference vs other option", null, null],
  ["More profitable?", null, null],
]);

const yearlingFormulas = [
  "=Assumptions!$B$4",
  "=Assumptions!$F$4",
  "=Assumptions!$B$5",
  "=MAX(0,B7-B6)",
  "=Assumptions!$H$4",
  "=MAX(Assumptions!$B$6,ROUNDUP(B8/B9,0))",
  "=Assumptions!$G$4",
  "=B5*B11",
  "=B5*Assumptions!$B$7",
  "=B5*Assumptions!$B$8",
  "=B5*B10*Assumptions!$B$14/(1-Assumptions!$B$13)",
  "=B15/Assumptions!$B$12",
  "=B16*Assumptions!$B$11",
  "=B5*B10*Assumptions!$B$15",
  "=B18*Assumptions!$B$16",
  "=B18*Assumptions!$B$17",
  "=B19*Assumptions!$B$18",
  "=B20*Assumptions!$B$19",
  "=B17+B21+B22",
  "=SUM(Assumptions!$B$24:$B$31)",
  "=B12+B13+B14+B23+B24",
  "=B5*(1-Assumptions!$B$10)",
  "=B26*Assumptions!$B$9",
  "=B27-B25",
  "=B28/B5",
  "=IFERROR(B28/B27,0)",
  "=IFERROR(B25/B26,0)",
  "=B28-C28",
  '=IF(B28>C28,"Yes","No")',
];
const grownFormulas = yearlingFormulas.map((f) =>
  f
    .replaceAll("B7", "C7")
    .replaceAll("B6", "C6")
    .replaceAll("B8", "C8")
    .replaceAll("B9", "C9")
    .replaceAll("B5", "C5")
    .replaceAll("B10", "C10")
    .replaceAll("B11", "C11")
    .replaceAll("B12", "C12")
    .replaceAll("B13", "C13")
    .replaceAll("B14", "C14")
    .replaceAll("B15", "C15")
    .replaceAll("B16", "C16")
    .replaceAll("B17", "C17")
    .replaceAll("B18", "C18")
    .replaceAll("B19", "C19")
    .replaceAll("B20", "C20")
    .replaceAll("B21", "C21")
    .replaceAll("B22", "C22")
    .replaceAll("B23", "C23")
    .replaceAll("B24", "C24")
    .replaceAll("B25", "C25")
    .replaceAll("B26", "C26")
    .replaceAll("B27", "C27")
    .replaceAll("B28", "C28")
    .replaceAll("Assumptions!$F$4", "Assumptions!$F$5")
    .replaceAll("Assumptions!$G$4", "Assumptions!$G$5")
    .replaceAll("Assumptions!$H$4", "Assumptions!$H$5")
    .replaceAll("C28-C28", "C28-B28")
    .replaceAll('IF(C28>C28,"Yes","No")', 'IF(C28>B28,"Yes","No")')
);
setFormulas(model, "B5:B33", yearlingFormulas.map((f) => [f]));
setFormulas(model, "C5:C33", grownFormulas.map((f) => [f]));

// Dashboard
setValues(dashboard, "A1:H1", [["Cattle Box Profitability Dashboard", null, null, null, null, null, null, null]]);
setValues(dashboard, "A3:C12", [
  ["Summary", "Yearling steers", "Grown steers"],
  ["Total profit", null, null],
  ["Profit / purchased head", null, null],
  ["Profit margin", null, null],
  ["Break-even revenue / saleable head", null, null],
  ["Days on property", null, null],
  ["Total feed cost", null, null],
  ["Total cost", null, null],
  ["Gross revenue", null, null],
  ["More profitable?", null, null],
]);
setFormulas(dashboard, "B4:C12", [
  ["=Model!B28", "=Model!C28"],
  ["=Model!B29", "=Model!C29"],
  ["=Model!B30", "=Model!C30"],
  ["=Model!B31", "=Model!C31"],
  ["=Model!B10", "=Model!C10"],
  ["=Model!B23", "=Model!C23"],
  ["=Model!B25", "=Model!C25"],
  ["=Model!B27", "=Model!C27"],
  ["=Model!B33", "=Model!C33"],
]);
setValues(dashboard, "E3:H10", [
  ["Decision snapshot", null, null, null],
  ["Best option", null, null, null],
  ["Profit advantage", null, null, null],
  ["Holding period difference", null, null, null],
  ["Feed cost difference", null, null, null],
  ["Purchase cost difference", null, null, null],
  ["Assumed revenue / head", null, null, null],
  ["Target weight", null, null, null],
]);
setFormulas(dashboard, "F4:F10", [
  ['=IF(Model!B28>Model!C28,"Yearling steers","Grown steers")'],
  ["=ABS(Model!B28-Model!C28)"],
  ["=ABS(Model!B10-Model!C10)"],
  ["=ABS(Model!B23-Model!C23)"],
  ["=ABS(Model!B12-Model!C12)"],
  ["=Assumptions!B9"],
  ["=Assumptions!B5"],
]);
setValues(dashboard, "A16:C19", [
  ["Chart data", "Yearling steers", "Grown steers"],
  ["Net profit", null, null],
  ["Total cost", null, null],
  ["Total feed cost", null, null],
]);
setFormulas(dashboard, "B17:C19", [
  ["=Model!B28", "=Model!C28"],
  ["=Model!B25", "=Model!C25"],
  ["=Model!B23", "=Model!C23"],
]);

dashboard.charts.add("ColumnClustered", dashboard.getRange("A16:C19"), "Auto").setPosition(dashboard.getRange("E13:H28"));
dashboard.charts.getItemAt(0).title.text = "Profit and cost comparison";
dashboard.charts.getItemAt(0).width = 520;
dashboard.charts.getItemAt(0).height = 320;

// Sensitivity
setValues(sensitivity, "A1:H1", [["Sensitivity Analysis", null, null, null, null, null, null, null]]);
setValues(sensitivity, "A3:D9", [
  ["Revenue / head", "Yearling profit", "Grown profit", "Best option"],
  [3800, null, null, null],
  [4200, null, null, null],
  [4400, null, null, null],
  [4800, null, null, null],
  [5200, null, null, null],
  [5600, null, null, null],
]);
setFormulas(sensitivity, "B4:D9", Array.from({ length: 6 }, (_, i) => {
  const r = i + 4;
  return [`=Model!B26*A${r}-Model!B25`, `=Model!C26*A${r}-Model!C25`, `=IF(B${r}>C${r},"Yearling","Grown")`];
}));

setValues(sensitivity, "F3:I9", [
  ["Average daily gain", "Yearling profit", "Grown profit", "Best option"],
  [0.6, null, null, null],
  [0.8, null, null, null],
  [1.0, null, null, null],
  [1.2, null, null, null],
  [1.4, null, null, null],
  [1.6, null, null, null],
]);

function profitFormula(optionCol, scenarioCell, mode) {
  const start = optionCol === "B" ? "Assumptions!$F$4" : "Assumptions!$F$5";
  const purchase = optionCol === "B" ? "Assumptions!$G$4" : "Assumptions!$G$5";
  const baseAdg = optionCol === "B" ? "Assumptions!$H$4" : "Assumptions!$H$5";
  const adg = mode === "adg" ? scenarioCell : baseAdg;
  const target = mode === "target" ? scenarioCell : "Assumptions!$B$5";
  const grainMultiplier = mode === "grain" ? scenarioCell : "1";
  const days = `MAX(Assumptions!$B$6,ROUNDUP(MAX(0,${target}-${start})/${adg},0))`;
  const hayCost = `(Assumptions!$B$4*(${days})*Assumptions!$B$14/(1-Assumptions!$B$13)/Assumptions!$B$12*Assumptions!$B$11)`;
  const lickKg = `(Assumptions!$B$4*(${days})*Assumptions!$B$15)`;
  const grainCost = `(${lickKg}*(Assumptions!$B$16*Assumptions!$B$18+Assumptions!$B$17*Assumptions!$B$19)*${grainMultiplier})`;
  const totalCost = `(Assumptions!$B$4*${purchase}+Assumptions!$B$4*Assumptions!$B$7+Assumptions!$B$4*Assumptions!$B$8+${hayCost}+${grainCost}+SUM(Assumptions!$B$24:$B$31))`;
  const revenue = `(Assumptions!$B$4*(1-Assumptions!$B$10)*Assumptions!$B$9)`;
  return `=${revenue}-${totalCost}`;
}

setFormulas(sensitivity, "G4:I9", Array.from({ length: 6 }, (_, i) => {
  const r = i + 4;
  return [profitFormula("B", `F${r}`, "adg"), profitFormula("C", `F${r}`, "adg"), `=IF(G${r}>H${r},"Yearling","Grown")`];
}));

setValues(sensitivity, "A12:D17", [
  ["Grain price multiplier", "Yearling profit", "Grown profit", "Best option"],
  [0.8, null, null, null],
  [1.0, null, null, null],
  [1.2, null, null, null],
  [1.5, null, null, null],
  [2.0, null, null, null],
]);
setFormulas(sensitivity, "B13:D17", Array.from({ length: 5 }, (_, i) => {
  const r = i + 13;
  return [profitFormula("B", `A${r}`, "grain"), profitFormula("C", `A${r}`, "grain"), `=IF(B${r}>C${r},"Yearling","Grown")`];
}));

setValues(sensitivity, "F12:I17", [
  ["Target finish weight", "Yearling profit", "Grown profit", "Best option"],
  [550, null, null, null],
  [575, null, null, null],
  [600, null, null, null],
  [625, null, null, null],
  [650, null, null, null],
]);
setFormulas(sensitivity, "G13:I17", Array.from({ length: 5 }, (_, i) => {
  const r = i + 13;
  return [profitFormula("B", `F${r}`, "target"), profitFormula("C", `F${r}`, "target"), `=IF(G${r}>H${r},"Yearling","Grown")`];
}));

// Formatting
for (const sheet of [dashboard, assumptions, model, sensitivity]) {
  sheet.showGridlines = false;
  sheet.getUsedRange().format.font.name = "Aptos";
  sheet.getUsedRange().format.font.size = 10;
}

for (const [sheet, titleRange] of [[dashboard, "A1:H1"], [assumptions, "A1:H1"], [model, "A1:C1"], [sensitivity, "A1:I1"]]) {
  fmt(sheet.getRange(titleRange), { fill: navy, color: "#FFFFFF", bold: true, size: 16, align: "center" });
}

fmt(assumptions.getRange("A3:C3"), { fill: teal, color: "#FFFFFF", bold: true });
fmt(assumptions.getRange("E3:H3"), { fill: teal, color: "#FFFFFF", bold: true });
fmt(assumptions.getRange("A23:C23"), { fill: teal, color: "#FFFFFF", bold: true });
fmt(assumptions.getRange("E9:H9"), { fill: navy, color: "#FFFFFF", bold: true });
fmt(assumptions.getRange("B4:B19"), { fill: amber });
fmt(assumptions.getRange("F4:H5"), { fill: amber });
fmt(assumptions.getRange("B24:B31"), { fill: amber });
fmt(assumptions.getRange("A4:C20"), { fill: light });
fmt(assumptions.getRange("A24:C31"), { fill: light });
fmt(assumptions.getRange("E10:H18"), { fill: softBlue, wrap: true });

fmt(model.getRange("A3:C3"), { fill: teal, color: "#FFFFFF", bold: true });
fmt(model.getRange("A4:A33"), { fill: softBlue, bold: true });
fmt(model.getRange("B4:C33"), { fill: light });

fmt(dashboard.getRange("A3:C3"), { fill: teal, color: "#FFFFFF", bold: true });
fmt(dashboard.getRange("E3:H3"), { fill: navy, color: "#FFFFFF", bold: true });
fmt(dashboard.getRange("A4:A12"), { fill: softBlue, bold: true });
fmt(dashboard.getRange("B4:C12"), { fill: light });
fmt(dashboard.getRange("E4:E10"), { fill: softBlue, bold: true });
fmt(dashboard.getRange("F4:H10"), { fill: green });
fmt(dashboard.getRange("A16:C16"), { fill: teal, color: "#FFFFFF", bold: true });
fmt(dashboard.getRange("A17:C19"), { fill: light });

for (const range of ["A3:D3", "F3:I3", "A12:D12", "F12:I12"]) {
  fmt(sensitivity.getRange(range), { fill: teal, color: "#FFFFFF", bold: true });
}
for (const range of ["A4:D9", "F4:I9", "A13:D17", "F13:I17"]) {
  fmt(sensitivity.getRange(range), { fill: light });
}

for (const sheet of [dashboard, assumptions, model, sensitivity]) {
  sheet.getUsedRange().format.borders.color = border;
}

fmt(assumptions.getRange("B7:B9"), { numberFormat: "$#,##0" });
fmt(assumptions.getRange("B11:B11"), { numberFormat: "$#,##0" });
fmt(assumptions.getRange("B18:B19"), { numberFormat: "$0.00" });
fmt(assumptions.getRange("B10:B10"), { numberFormat: "0.0%" });
fmt(assumptions.getRange("B13:B17"), { numberFormat: "0.0%" });
fmt(assumptions.getRange("G4:G5"), { numberFormat: "$#,##0" });
fmt(assumptions.getRange("H4:H5"), { numberFormat: "0.0" });
fmt(assumptions.getRange("B24:B31"), { numberFormat: "$#,##0" });

fmt(model.getRange("B11:C14"), { numberFormat: "$#,##0" });
fmt(model.getRange("B17:C17"), { numberFormat: "$#,##0" });
fmt(model.getRange("B21:C25"), { numberFormat: "$#,##0" });
fmt(model.getRange("B27:C29"), { numberFormat: "$#,##0" });
fmt(model.getRange("B31:C32"), { numberFormat: "$#,##0" });
fmt(model.getRange("B30:C30"), { numberFormat: "0.0%" });
fmt(model.getRange("B5:C10"), { numberFormat: "0.0" });
fmt(model.getRange("B15:C16"), { numberFormat: "0.0" });
fmt(model.getRange("B18:C20"), { numberFormat: "0.0" });
fmt(model.getRange("B26:C26"), { numberFormat: "0.0" });

fmt(dashboard.getRange("B4:C5"), { numberFormat: "$#,##0" });
fmt(dashboard.getRange("B6:C6"), { numberFormat: "0.0%" });
fmt(dashboard.getRange("B7:C7"), { numberFormat: "$#,##0" });
fmt(dashboard.getRange("B8:C8"), { numberFormat: "0" });
fmt(dashboard.getRange("B9:C11"), { numberFormat: "$#,##0" });
fmt(dashboard.getRange("F5:F7"), { numberFormat: "$#,##0" });
fmt(dashboard.getRange("F8:F8"), { numberFormat: "$#,##0" });
fmt(dashboard.getRange("F9:F9"), { numberFormat: "$#,##0" });
fmt(dashboard.getRange("F10:F10"), { numberFormat: "0" });
fmt(dashboard.getRange("B17:C19"), { numberFormat: "$#,##0" });

for (const range of ["B4:C9", "G4:H9", "B13:C17", "G13:H17"]) {
  fmt(sensitivity.getRange(range), { numberFormat: "$#,##0" });
}
fmt(sensitivity.getRange("A13:A17"), { numberFormat: "0%" });

widths(dashboard, { A: 28, B: 18, C: 18, D: 3, E: 26, F: 18, G: 12, H: 12 });
widths(assumptions, { A: 28, B: 14, C: 30, D: 3, E: 34, F: 16, G: 16, H: 22 });
widths(model, { A: 32, B: 18, C: 18 });
widths(sensitivity, { A: 22, B: 18, C: 18, D: 14, E: 3, F: 22, G: 18, H: 18, I: 14 });

// Conditional highlighting for winner cells.
dashboard.getRange("B12:C12").format.fill.color = green;
model.getRange("B33:C33").format.fill.color = green;
sensitivity.getRange("D4:D9").format.fill.color = green;
sensitivity.getRange("I4:I9").format.fill.color = green;
sensitivity.getRange("D13:D17").format.fill.color = green;
sensitivity.getRange("I13:I17").format.fill.color = green;

// Compact verification.
const dashboardCheck = await workbook.inspect({
  kind: "table",
  range: "Dashboard!A1:H20",
  include: "values,formulas",
  tableMaxRows: 20,
  tableMaxCols: 8,
});
console.log(dashboardCheck.ndjson);

const modelCheck = await workbook.inspect({
  kind: "table",
  range: "Model!A3:C33",
  include: "values,formulas",
  tableMaxRows: 31,
  tableMaxCols: 3,
});
console.log(modelCheck.ndjson);

const errors = await workbook.inspect({
  kind: "match",
  searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
  options: { useRegex: true, maxResults: 300 },
  summary: "final formula error scan",
});
console.log(errors.ndjson);

for (const [sheetName, range] of [
  ["Dashboard", "A1:H30"],
  ["Assumptions", "A1:H31"],
  ["Model", "A1:C33"],
  ["Sensitivity", "A1:I18"],
]) {
  await workbook.render({ sheetName, range, scale: 2 });
  console.log(`rendered ${sheetName}`);
}

const outputDir = new URL("../outputs/cattle-box-profitability/", import.meta.url).pathname;
await fs.mkdir(outputDir, { recursive: true });
const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(`${outputDir}/cattle_box_profitability_model.xlsx`);
console.log(`${outputDir}/cattle_box_profitability_model.xlsx`);
