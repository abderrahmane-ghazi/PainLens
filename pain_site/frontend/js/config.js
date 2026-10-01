/* config.js – single source of truth: diseases, signal parameters, API address */
(function () {
  // When the page is served by the backend (http://127.0.0.1:8000) calls are same-origin.
  // When opened any other way (Live Server, file://) we call the backend directly.
  var servedByBackend = location.protocol.indexOf("http") === 0 && location.port === "8000";

  // Diseases shown in the dropdown. Edit this list freely.
  var DISEASES = [
    "Rheumatoid arthritis",
    "Osteoarthritis",
    "Fibromyalgia",
    "Chronic low back pain",
    "Sciatica",
    "Migraine",
    "Diabetic neuropathy",
    "Post-surgical pain",
    "Cancer-related pain",
    "Sickle cell disease",
    "Endometriosis",
    "Chronic pancreatitis",
    "Kidney stones",
    "Other"
  ];

  // key      = exact field name expected by the backend (/predict)
  // min/max  = hard limits (typo protection, same as the backend)
  // typical  = range seen in the training data; values outside it are flagged
  var SIGNALS = [
    { key: "frequence_cardiaque_bpm",    label: "Heart rate",               unit: "bpm", min: 20, max: 250, typical: [50, 130] },
    { key: "ECG_HRV_RMSSD_ms",           label: "Heart rate variability (RMSSD)", unit: "ms", min: 0, max: 300, typical: [8, 76] },
    { key: "PPG_amplitude_au",           label: "PPG amplitude",            unit: "a.u.", min: 0, max: 5,   typical: [0.2, 1.5] },
    { key: "conductance_cutanee_GSR_uS", label: "Skin conductance (GSR)",   unit: "µS",  min: 0, max: 50,  typical: [0.9, 12.5] },
    { key: "temperature_cutanee_C",      label: "Skin temperature",         unit: "°C",  min: 20, max: 45, typical: [29.7, 35.2] },
    { key: "respiration_rpm",            label: "Respiration rate",         unit: "rpm", min: 1, max: 60,  typical: [9.3, 29] },
    { key: "activite_musculaire_EMG_uV", label: "Muscle activity (EMG)",    unit: "µV",  min: 0, max: 500, typical: [3, 56.3] }
  ];

  // Severity bands for the 0–10 score
  function severity(score) {
    if (score < 0.5) return { label: "No pain", detail: "No meaningful pain signal detected." };
    if (score < 3.5) return { label: "Mild pain", detail: "Score 1 to 3 on the 0–10 scale." };
    if (score < 6.5) return { label: "Moderate pain", detail: "Score 4 to 6 on the 0–10 scale." };
    return { label: "Severe pain", detail: "Score 7 to 10 on the 0–10 scale." };
  }

  // Scale colour for a given score (matches the gradient in style.css)
  function scoreColor(score) {
    var t = Math.max(0, Math.min(10, score)) / 10;
    var stops = [[47, 158, 120], [227, 166, 43], [197, 55, 46]];
    var a = t < 0.5 ? stops[0] : stops[1];
    var b = t < 0.5 ? stops[1] : stops[2];
    var k = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    var c = a.map(function (v, i) { return Math.round(v + (b[i] - v) * k); });
    return "rgb(" + c.join(",") + ")";
  }

  window.PainApp = {
    API_BASE: servedByBackend ? "" : "http://127.0.0.1:8000",
    DISEASES: DISEASES,
    SIGNALS: SIGNALS,
    severity: severity,
    scoreColor: scoreColor
  };
})();
