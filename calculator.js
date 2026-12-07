"use strict";
const form = document.getElementById("measurements");
const inputRows = [...form.querySelectorAll("tbody tr")];
const resultTable = document.getElementById("result-table");
const copy = document.getElementById("copy-table");
const status = document.getElementById("copy-status");

function calculateRows(rows) {
  const baseline = [null,null,null];
  return rows.filter(row => row.symptoms || row.values.some(value => value !== null))
    .map(({label,values,symptoms}) => {
    const deltas = values.map((value,index) => {
      if (value === null) return null;
      baseline[index] ??= value;
      return value - baseline[index];
    });
    return {label,values,deltas,symptoms};
  });
}

function readMeasurement(input) {
  return input.value !== "" && input.validity.valid && Number.isSafeInteger(input.valueAsNumber)
    ? input.valueAsNumber : null;
}

function signed(delta) {
  if (delta === null) return "—";
  return delta > 0 ? "+" + delta : String(delta);
}

function render() {
  status.textContent = "";
  const results = calculateRows(inputRows.map(row => ({
    label:row.querySelector("th").textContent,
    values:[...row.querySelectorAll("[data-measure]")].map(readMeasurement),
    symptoms: row.querySelector("[data-symptoms]")?.value.trim() ?? ""
  })));
  resultTable.tBodies[0].replaceChildren(...results.map(({label,values,deltas,symptoms}) => {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = label;
    tr.append(th);
    for (const text of [...values.map(n => n ?? "—"), ...deltas.map(signed)]) {
      const td = document.createElement("td");
      td.textContent = text;
      tr.append(td);
    }
    const notes = document.createElement("td");
    notes.className = "symptom-cell";
    notes.textContent = symptoms || "—";
    tr.append(notes);
    return tr;
  }));
  resultTable.hidden = !results.length;
  document.getElementById("empty").hidden = !!results.length;
  copy.disabled = !results.length;
}

form.addEventListener("input",render);
form.addEventListener("submit",event => event.preventDefault());
form.addEventListener("reset",() => queueMicrotask(render));
copy.addEventListener("click",() => {
  const rich = resultTable.cloneNode(true);
  for (const notes of rich.querySelectorAll(".symptom-cell")) {
    const text = notes.textContent.replace(/\s+/g, " ").trim();
    notes.textContent = /^[=+@-]/.test(text) ? "'" + text : text;
  }
  const plain = [...rich.rows].map((row,index) => [...row.cells]
    .map((cell,column) => index === 0
      ? resultTable.rows[0].cells[column].innerText.replace(/\s+/g," ")
      : cell.textContent)
    .join("\t")).join("\r\n");
  for (const cell of rich.querySelectorAll("th,td")) {
    cell.style.cssText = "padding:4px 8px;border:1px solid #cad8dc;text-align:left";
  }
  let copied = false;
  function handleCopy(event) {
    event.clipboardData.setData("text/plain",plain);
    event.clipboardData.setData("text/html",rich.outerHTML);
    event.preventDefault();
    copied = true;
  }
  document.addEventListener("copy",handleCopy);
  try { document.execCommand("copy"); }
  catch { /* The browser can block clipboard access. */ }
  finally { document.removeEventListener("copy",handleCopy); }
  status.textContent = copied ? "Table copied." : "Clipboard access was blocked.";
});
render();

function setupTimer() {
  const display = document.getElementById("elapsed-time");
  if (!display) return;
  const toggle = document.getElementById("timer-toggle");
  const reset = document.getElementById("timer-reset");
  let elapsed = 0;
  let startedAt = null;
  let interval = null;

  function update() {
    const running = startedAt === null ? 0 : performance.now() - startedAt;
    const seconds = Math.floor((elapsed + running) / 1000);
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    display.textContent = minutes + ":" + String(seconds % 60).padStart(2, "0");
  }

  function stop() {
    if (startedAt !== null) elapsed += performance.now() - startedAt;
    startedAt = null;
    clearInterval(interval);
    interval = null;
    toggle.textContent = "Start";
  }

  toggle.addEventListener("click", () => {
    if (startedAt === null) {
      startedAt = performance.now();
      interval = setInterval(update, 100);
      toggle.textContent = "Pause";
    } else {
      stop();
    }
    update();
  });

  reset.addEventListener("click", () => {
    stop();
    elapsed = 0;
    update();
  });
}

setupTimer();
