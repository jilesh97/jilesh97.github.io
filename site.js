"use strict";
const byId = id => document.getElementById(id);
const menu = byId("menu");
function showMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.textContent = open ? "Close" : "Menu";
}
menu.onclick = () => showMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", event => {
  if (event.target !== menu) showMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    showMenu(false);
    menu.focus();
  }
});

const replay = byId("replay");
const sample = byId("sample");
const samples = [
  ["02:59:45", 128, 7, true],
  ["02:59:48", 339, 7, true],
  ["02:59:51", 467, 7, true],
  ["02:59:54", 511, 7, true],
  ["02:59:57", 72, 8, false],
  ["03:00:00", 75, 8, false]
];
function showSample() {
  const [time, memory, kills, visible] = samples[sample.valueAsNumber];
  byId("reading").textContent = `${time} UTC · ${memory} MiB · Group OOM kills: ${kills} · PID ${visible ? "visible" : "not visible"}`;
}
sample.oninput = showSample;
showSample();
if (location.hash === "#replay") replay.open = true;
document.querySelector('a[href="#replay"]').onclick = () => { replay.open = true; };

function compare(before) {
  byId("comparison").classList.toggle("before", before);
  byId("before").setAttribute("aria-pressed", String(before));
  byId("after").setAttribute("aria-pressed", String(!before));
  byId("environment").textContent = before ? "Local workstation" : "Autoscaling AWS runners";
  byId("duration").textContent = before ? "~65 min" : "23–30 min";
  byId("architecture").textContent = before
    ? "GitLab → Local runner → Build results"
    : "GitLab → EC2 runner pool → Build results";
}
byId("before").onclick = () => compare(true);
byId("after").onclick = () => compare(false);

class ReportError extends Error {}
function analyse(xml) {
  if (xml.length > 32000 || xml.includes("<!")) {
    throw new ReportError("Use a small sample without declarations or comments.");
  }
  const suite = new DOMParser().parseFromString(xml, "application/xml").documentElement;
  if (suite.tagName !== "testsuite" || !suite.getAttribute("name")?.trim() ||
      !suite.children.length || suite.querySelector("parsererror")) {
    throw new ReportError("Check your XML. Use one named testsuite containing test cases.");
  }
  const groups = new Map();
  let raw = 0, duplicates = 0;
  const failed = status => status === "error" || status === "failure";
  for (const test of suite.children) {
    const name = test.getAttribute("name")?.trim();
    const classname = test.getAttribute("classname")?.trim() || "";
    const number = test.getAttribute("attempt");
    if (test.tagName !== "testcase" || !name || !/^[1-9][0-9]{0,5}$/.test(number)) {
      throw new ReportError("Each testcase needs a name and attempt from 1 to 999999.");
    }
    const outcome = test.firstElementChild;
    if (outcome && (test.children.length > 1 || outcome.children.length ||
        !["error","failure","skipped"].includes(outcome.tagName))) {
      throw new ReportError("Use one failure, error, skipped or no outcome element.");
    }
    const status = outcome?.tagName || "passed";
    if (failed(status)) raw++;
    const key = JSON.stringify([classname,name]);
    if (!groups.has(key)) groups.set(key, new Map());
    const history = groups.get(key);
    const attempt = Number(number);
    if (history.has(attempt)) {
      if (history.get(attempt) !== status) throw new ReportError("Conflicting results for one attempt.");
      duplicates++;
    }
    history.set(attempt, status);
  }
  const tests = [];
  for (const [key, history] of groups) {
    const [classname,name] = JSON.parse(key);
    let status = history.get(Math.max(...history.keys()));
    if (failed(status)) status = "failed";
    else if (status === "passed" && [...history.values()].some(failed)) status = "recovered";
    tests.push({classname,name,status,attempts:history.size});
  }
  return {raw, duplicates, tests, remaining:tests.filter(test => test.status === "failed").length};
}

const input = document.querySelector("textarea");
function run() {
  byId("result").hidden = true;
  byId("problem").hidden = true;
  let report;
  try {
    report = analyse(input.value);
  } catch (error) {
    if (!(error instanceof ReportError)) throw error;
    byId("problem").textContent = error.message;
    byId("problem").hidden = false;
    return;
  }
  byId("raw").textContent = report.raw;
  byId("remaining").textContent = report.remaining;
  byId("duplicates").textContent = `${report.duplicates} duplicate row${report.duplicates === 1 ? "" : "s"} removed`;
  const rows = byId("rows");
  rows.replaceChildren();
  for (const test of report.tests) {
    const row = document.createElement("div");
    row.className = "event";
    const label = document.createElement("code");
    label.textContent = [test.classname,test.name].filter(Boolean).join(".") +
      ` · ${test.attempts} attempt${test.attempts === 1 ? "" : "s"}`;
    const outcome = document.createElement("span");
    outcome.textContent = outcome.className = test.status;
    row.append(label,outcome);
    rows.append(row);
  }
  byId("result").hidden = false;
}
byId("edit").onclick = () => {
  const editor = byId("editor");
  editor.hidden = !editor.hidden;
  byId("edit").setAttribute("aria-expanded", String(!editor.hidden));
  byId("edit").textContent = editor.hidden ? "Edit XML" : "Hide XML";
  if (editor.hidden) run();
  else input.focus();
};
input.oninput = () => {
  byId("result").hidden = true;
  byId("problem").hidden = true;
};
byId("run").onclick = run;
byId("reset").onclick = () => {
  input.value = input.defaultValue;
  run();
};
run();
