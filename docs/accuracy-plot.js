// Published runs from reports/index.json. Dates are public model launches.
const accuracy = {
  "two": [
    {
      "minimal": 43.75,
      "english": 69.79166666666666
    },
    {
      "minimal": 48.95833333333333,
      "english": 84.375
    },
    {
      "minimal": 44.79166666666667,
      "english": 62.5
    },
    {
      "minimal": 98.95833333333334,
      "english": 100
    }
  ],
  "four": [
    {
      "minimal": 100 * 82 / 192,
      "english": 100 * 153 / 192
    },
    {
      "minimal": 100 * 76 / 192,
      "english": 100 * 143 / 192
    },
    {
      "minimal": 100 * 67 / 192,
      "english": 100 * 118 / 192
    },
    {
      "minimal": 100 * 192 / 192,
      "english": 100 * 191 / 192
    }
  ]
};

const models = ["GPT-4o mini (default)", "GPT-4.1 mini (default)", "GPT-5.4 nano (default)", "GPT-6 Luna (low)"];
const shortNames = ["4o mini (default)", "4.1 mini (default)", "5.4 nano (default)", "Luna (low)"];
const releaseDates = ["2024-07-18", "2025-04-14", "2026-03-17", "2026-09-22"];
function releaseCompare(a, b) {
  return a.releaseDate.localeCompare(b.releaseDate);
}

// UTC avoids local time-zone shifts. Multiple configurations share the same date.
function timeline(dates) {
  const days = dates.map(date => Date.parse(date));
  const span = days.at(-1) - days[0];
  const x = days.map(day => span ? 12 + 76 * (day - days[0]) / span : 50);
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short", day: span < 180 * 86400000 ? "numeric" : undefined,
    year: "numeric", timeZone: "UTC"
  });
  return { x, labels: days.map(day => fmt.format(day)) };
}

const plot = document.querySelector("#accuracy-overview");
const tabs = Array.from(document.querySelectorAll("[role=tab][data-tier]"));
let tier = tabs.at(-1).dataset.tier;
const storageKey = "conlang-chart-settings-v1";
const conditions = document.querySelector("#plot-conditions");
const scale = document.querySelector("#plot-scale");
const grid = plot.querySelector(".scatter-grid");
const detail = plot.querySelector(".scatter-detail");
const note = plot.querySelector("#scatter-note");
const legend = plot.querySelector(".scatter-key");
const modelKey = plot.querySelector("#scatter-model-key");
const conditionNames = { minimal: "Conlang score", english: "English control" };

function showEfficiency(series) {
  const bars = document.querySelector("#efficiency-bars");
  const usage = document.querySelector("#usage-detail");
  bars.replaceChildren();
  const maximum = Math.max(1, ...series.map(model => model.details.minimal.perThousand));
  for (const model of series) {
    const data = model.details.minimal;
    const row = document.createElement("div");
    row.className = "efficiency-row";
    const label = document.createElement("strong");
    label.textContent = model.name;
    const value = document.createElement("strong");
    value.textContent = data.perThousand.toFixed(2);
    const track = document.createElement("span");
    track.className = "track";
    const bar = document.createElement("i");
    bar.style.width = (100 * data.perThousand / maximum) + "%";
    track.append(bar);
    const info = document.createElement("small");
    info.textContent = `${model.scores.minimal}% correct · ${data.correct}/${tier6Research.questions} answers · ${(data.input + data.output).toLocaleString("en-US")} tokens`;
    const breakdown = document.createElement("p");
    breakdown.textContent = `${model.shortName} · ${data.perThousandOutput.toFixed(2)} correct per 1,000 output tokens`;
    usage.append(breakdown);
    row.append(label);
    row.append(value);
    row.append(track);
    row.append(info);
    bars.append(row);
  }
}

function render() {
  grid.replaceChildren();
  modelKey.replaceChildren();
  const isFour = tier === "four";
  const isResearch = tier === "research";
  const isTier4 = tier === "tier4";
  const isTier5 = tier === "tier5";
  const isTier6 = tier === "tier6";
  const isExperimental = isResearch || isTier4 || isTier5 || isTier6;
  const series = isTier6 ? tier6Research.models.slice()
    : isTier5 ? tier5Research.models.slice() : isTier4 ? tier4Research.models.slice()
    : isResearch ? tier3Research.models.slice() : null;
  if (series) series.sort(releaseCompare);

  modelKey.hidden = false;

  const questionCount = isTier6 ? tier6Research.questions : isResearch ? 48 : isFour || isTier4 ? 192 : 96;
  const storyCount = isTier6 ? tier6Research.stories : isExperimental ? 48 : questionCount / 4;
  const activeModels = isExperimental ? series.map(model => model.name) : models;
  const activeShortNames = isExperimental ? series.map(model => model.shortName) : shortNames;
  const activeDates = isExperimental ? series.map(model => model.releaseDate) : releaseDates;
  const selected = Array.from(conditions.querySelectorAll("input:checked"), input => input.value);
  const time = timeline(activeDates);
  const both = selected.length === 2;
  const logarithmic = scale.checked;
  const position = value => logarithmic ? 100 * (Math.log10(value) - 1) : value;
  const ticks = logarithmic ? [10, 20, 40, 60, 100] : [0, 25, 50, 75, 100];
  plot.querySelector("#scatter-label").textContent = logarithmic
    ? "Accuracy (% correct, log scale)" : "Accuracy (% correct)";
  grid.classList.toggle("paired", both);
  for (const key of Object.keys(conditionNames)) {
    legend.querySelector("." + key).hidden = !selected.includes(key);
  }
  detail.textContent = selected.length ? "Select a point or model for details." : "Choose a reading condition to show scores.";
  if (isTier6 && selected.length) detail.textContent = "Select a point or model for token use and cost.";
  note.textContent = isTier6
    ? "Terra reached the 5,120-token limit on one conlang story and returned no answers. That accounts for the entire gap. Both models scored 18/18 on the other three stories and 24/24 in English."
    : isTier5
    ? `Rules are revealed one at a time over 8 stages. The graph covers 48 stories for Haiku and 8 for Sonnet. On the ${tier5Research.pairedStories} shared stories, ${tier5Research.paired.map(m => m.shortName + " scored " + m.minimal.toFixed(2) + "%").join(" and ")}.`
    : isTier4
    ? "48 longer stories per configuration, four questions each. Scores use the final JSON array; extra preceding text is allowed. Fresh contexts; results are provisional and cannot be compared directly across tiers."
    : isResearch
    ? "Exploratory five-object grammar: 48 stories per model, one question per story. Scores use the final JSON array; extra preceding text is allowed. Sonnet high reached its output limit on 30 of 48 conlang stories, counted as incorrect. Results are preliminary and not directly comparable with earlier tiers."
    : isFour
    ? "48 four-transfer stories per model. Luna used low reasoning with a 2,048-token cap."
    : "24 reference stories per model. Luna used low reasoning with a 512-token cap.";
  plot.querySelector("#condition-description").textContent = isTier6
    ? "The conlang score measures how often a model identifies the right person in a new two-line relay. English is a separate control."
    : isTier5
    ? "The conlang score is the mean accuracy over all disclosure stages, from no rules to every rule. English is a separate control. Select a point for its score."
    : isTier4
    ? "The conlang score is correct answers with no disclosed suffix meanings. English is a separate control. Select a point for its score."
    : isResearch
    ? "The conlang score is the percentage correct. English is a separate control. Select a point for its score."
    : "The conlang score is the percentage correct with minimal clues. English is a separate control. Select a point for its score.";
  plot.querySelector("#research-note").hidden = !isResearch;
  plot.querySelector("#tier4-note").hidden = !isTier4;
  plot.querySelector("#tier5-note").hidden = !isTier5;
  plot.querySelector("#tier6-note").hidden = !isTier6;

  for (const value of ticks) {
    const tick = document.createElement("div");
    tick.className = "scatter-tick";
    tick.setAttribute("aria-hidden", "true");
    tick.style.setProperty("--y", position(value) + "%");
    const label = document.createElement("span");
    label.textContent = value + "%";
    tick.append(label);
    grid.append(tick);
  }

  const marks = new Map();
  let lastLabel = -Infinity;
  activeModels.forEach((model, i) => {
    const column = document.createElement("div");
    column.className = "scatter-column";
    column.style.left = time.x[i] + "%";
    const firstOnDate = !i || activeDates[i] !== activeDates[i - 1];
    const gap = Math.max(15, 6000 / (grid.clientWidth || 320));
    if (firstOnDate && (time.x[i] === time.x.at(-1) ||
        (time.x[i] - lastLabel >= gap && time.x.at(-1) - time.x[i] >= gap))) {
      const axisLabel = document.createElement("span");
      axisLabel.className = "scatter-date";
      axisLabel.textContent = time.labels[i];
      column.append(axisLabel);
      lastLabel = time.x[i];
    }
    const scores = isExperimental ? series[i].scores : accuracy[tier][i];
    const keyItem = document.createElement("button");
    keyItem.type = "button";
    keyItem.className = "scatter-model-entry";
    const scoreSummary = scores && selected.length
      ? selected.map(key => `${conditionNames[key]} ${(scores[key] + 1e-10).toFixed(2)}%`).join(" · ")
      : "Select a reading condition";
    keyItem.setAttribute("aria-label", `${i+1} · ${model} · ${activeDates[i]} · ${scoreSummary}`);
    const badge = document.createElement("b");
    badge.textContent = String(i + 1);
    const identity = document.createElement("span");
    identity.textContent = activeShortNames[i];
    const date = document.createElement("small");
    date.textContent = new Date(activeDates[i]).toLocaleDateString("en-US", {
      timeZone: "UTC", day: "numeric", month: "short", year: "numeric"
    });
    identity.append(date);
    keyItem.append(badge);
    keyItem.append(identity);
    for (const key of selected) {
      const value = document.createElement("strong");
      value.className = key;
      value.textContent = (scores[key] + 1e-10).toFixed(2) + "%";
      keyItem.append(value);
    }
    modelKey.append(keyItem);
    const messages = [];
    if (both) {
      const connector = document.createElement("span");
      connector.className = "scatter-connector";
      connector.setAttribute("aria-hidden", "true");
      const low = Math.min(position(scores.minimal), position(scores.english));
      connector.style.bottom = low + "%";
      connector.style.height = Math.abs(position(scores.minimal) - position(scores.english)) + "%";
      column.append(connector);
    }
    for (const key of selected) {
      if (!scores) break;
      const result = scores[key];
      const count = Math.round(result * questionCount / 100);
      const name = model;
      let message = `${name} · ${activeDates[i]} · ${conditionNames[key]} · ${storyCount} stories · ${(result + 1e-10).toFixed(2)}% (${count}/${questionCount})`;
      if (isTier6) {
        const usage = series[i].details[key];
        message += ` · ${usage.input.toLocaleString("en-US")} input tokens · ${usage.output.toLocaleString("en-US")} output tokens including ${usage.reasoning.toLocaleString("en-US")} reasoning · $${usage.cost.toFixed(3)} at list prices`;
        if (usage.capped) message += ` · ${usage.capped} capped`;
      } else if (isTier5) {
        const item = series[i];
        const curve = item.stageCurve;
        message = `${name} · ${activeDates[i]} · ${conditionNames[key]} · ${item.stories} stories · ${result.toFixed(2)}%`;
        if (key === "minimal") {
          message += ` (95% interval ${item.interval[0].toFixed(1)}–${item.interval[1].toFixed(1)}) · ${curve[0].toFixed(1)}% with no rules, ${curve.at(-1).toFixed(1)}% with all ${curve.length - 1}`;
          if (item.refused) message += ` · ${item.refused} refused response${item.refused === 1 ? '' : 's'} scored as wrong`;
          if (item.capped) message += ` · ${item.capped} response${item.capped === 1 ? '' : 's'} hit the output cap`;
        }
      } else if (isExperimental) {
        const item = series[i];
        const strict = item.strictScores[key];
        const format = item.formatCompliance[key];
        const capped = item.capped[key];
        message += ` · Original strict score ${strict.toFixed(2)}% · Complete bare-JSON responses ${format.toFixed(2)}% (${Math.round(format * storyCount / 100)}/${storyCount})`;
        if (capped) message += ` · ${capped} response${capped === 1 ? '' : 's'} hit the output cap`;
      }
      messages.push(message);
      const id = [activeDates[i], key, result].join("/");
      if (!marks.has(id)) {
        const point = document.createElement("button");
        point.type = "button";
        point.className = "scatter-point " + key;
        point.style.setProperty("--y", position(result) + "%");
        const marker = document.createElement("span");
        marker.className = "scatter-point-number";
        marker.setAttribute("aria-hidden", "true");
        point.append(marker);
        column.append(point);
        marks.set(id, { point, marker, messages: [], indices: [], x: time.x[i], y: position(result) });
      }
      const group = marks.get(id);
      group.indices.push(i + 1);
      group.messages.push(message);
    }
    keyItem.addEventListener("click", () => {
      detail.textContent = messages.join(" • ");
      for (const mark of marks.values()) mark.point.classList.toggle("chosen", mark.indices.includes(i + 1));
    });
    grid.append(column);
  });
  // Keep date guides fixed. Pack colliding symbols around their guide, including
  // chains of three near-equal scores. A small leader connects displaced marks.
  const placed = [];
  const width = grid.clientWidth || 320;
  const height = grid.clientHeight || 300;
  for (const group of [...marks.values()].sort((a, b) => a.x - b.x || b.y - a.y)) {
    const { point, marker, indices, messages, x, y } = group;
    marker.textContent = indices.join("·");
    const half = Math.max(11, marker.offsetWidth / 2 || 0);
    const center = x * width / 100;
    const close = placed.filter(m => Math.abs(m.y - y) * height / 100 < 23);
    const candidates = [center, ...close.flatMap(m => [m.left - half - 3, m.right + half + 3])];
    const target = candidates.filter(px => px >= half - 6 && px <= width - half + 6 &&
      close.every(m => px + half < m.left || px - half > m.right))
      .sort((a,b) => Math.abs(a - center) - Math.abs(b - center))[0] ?? center;
    placed.push({ left: target - half, right: target + half, y });
    if (target !== center) {
      point.style.left = (target - center) + "px";
      point.style.setProperty("--leader", Math.abs(target - center) + "px");
      point.style.setProperty("--origin", Math.min(center - target, 0) + "px");
    }
    const description = messages.join(" • ");
    point.setAttribute("aria-label", description);
    const reveal = () => {
      detail.textContent = description;
      for (const mark of marks.values()) mark.point.classList.toggle("chosen", mark === group);
    };
    point.addEventListener("focus", reveal);
    point.addEventListener("click", reveal);
  }
}

function saveSettings() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      tier, scale: scale.checked ? "log" : "linear",
      conditions: Array.from(conditions.querySelectorAll("input:checked"), input => input.value)
    }));
  } catch (_) { /* Storage can be unavailable in private browsing. */ }
}
function selectTier(value) {
  tier = value;
  tabs.forEach(tab => {
    const active = tab.dataset.tier === tier;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  render();
  saveSettings();
}
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && tabs.some(tab => tab.dataset.tier === saved.tier)) tier = saved.tier;
  if (saved && ["linear", "log"].includes(saved.scale)) scale.checked = saved.scale === "log";
  if (saved && Array.isArray(saved.conditions)) {
    conditions.querySelectorAll("input").forEach(input => { input.checked = saved.conditions.includes(input.value); });
  }
} catch (_) { /* Use defaults when storage is unavailable or malformed. */ }
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTier(tab.dataset.tier));
  tab.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
    selectTier(tabs[next].dataset.tier);
  });
});
conditions.addEventListener("change", () => { render(); saveSettings(); });
scale.addEventListener("change", () => { render(); saveSettings(); });
tabs.forEach(tab => {
  const active = tab.dataset.tier === tier;
  tab.setAttribute("aria-selected", String(active));
  tab.tabIndex = active ? 0 : -1;
});
showEfficiency(tier6Research.models.slice().sort((a, b) => b.details.minimal.perThousand - a.details.minimal.perThousand));
plot.hidden = false;
render();
if (typeof ResizeObserver !== "undefined") {
  let width = grid.clientWidth;
  new ResizeObserver(() => {
    if (grid.clientWidth === width) return;
    width = grid.clientWidth;
    render();
  }).observe(grid);
}
