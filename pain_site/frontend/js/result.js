/* result.js – shows the prediction on result.html. */
(function () {
  var params = new URLSearchParams(location.search);
  var record = PainApp.storage.getLast();

  // Opened from the history page: ?id=...
  if (params.get("id")) {
    var found = PainApp.storage.getHistory().filter(function (r) { return r.id === params.get("id"); })[0];
    if (found) record = found;
  }

  var empty = document.getElementById("no-result");
  var content = document.getElementById("result-content");

  if (!record) {
    empty.hidden = false;
    return;
  }
  content.hidden = false;

  function set(id, text) { document.getElementById(id).textContent = text; }

  // Patient
  set("p-name", record.patient.name);
  set("p-age", record.patient.age + " years");
  set("p-disease", record.patient.disease);
  set("p-date", new Date(record.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }));

  // Score
  var score = record.result.pain_score;
  var sev = PainApp.severity(score);
  set("score-number", String(record.result.rounded));
  set("score-label", sev.label);
  set("score-detail", "Model estimate: " + score.toFixed(2) + " out of 10. " + sev.detail);

  // Marker on the scale: starts at 0, slides to the score (one animation, on load)
  var marker = document.getElementById("scale-marker");
  marker.setAttribute("data-value", score.toFixed(1));
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { marker.style.left = (score / 10) * 100 + "%"; });
  });

  // Scale ticks 0..10
  var ticks = document.getElementById("scale-ticks");
  for (var i = 0; i <= 10; i++) {
    var t = document.createElement("span");
    t.textContent = i;
    ticks.appendChild(t);
  }

  // Signals table + out-of-range warning
  var body = document.getElementById("signals-body");
  var outside = [];
  PainApp.SIGNALS.forEach(function (s) {
    var v = record.signals[s.key];
    var tr = document.createElement("tr");

    var th = document.createElement("th");
    th.scope = "row";
    th.textContent = s.label;
    th.style.color = "var(--ink)";
    th.style.fontWeight = "600";
    tr.appendChild(th);

    var tdVal = document.createElement("td");
    tdVal.className = "num";
    tdVal.textContent = v + " " + s.unit;
    if (v < s.typical[0] || v > s.typical[1]) {
      outside.push(s.label.toLowerCase());
      var flag = document.createElement("span");
      flag.className = "flag";
      flag.textContent = v < s.typical[0] ? "Below typical" : "Above typical";
      tdVal.appendChild(flag);
    }
    tr.appendChild(tdVal);

    var tdRange = document.createElement("td");
    tdRange.className = "num";
    tdRange.textContent = s.typical[0] + " to " + s.typical[1];
    tr.appendChild(tdRange);
    body.appendChild(tr);
  });

  if (outside.length) {
    var notice = document.getElementById("range-notice");
    notice.textContent = "Outside the range the model learned from: " + outside.join(", ") +
      ". Read this score with extra caution and check the readings.";
    notice.hidden = false;
  }

  document.getElementById("print-btn").addEventListener("click", function () { window.print(); });
})();
