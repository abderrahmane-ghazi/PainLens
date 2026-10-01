/* intake.js – patient form on index.html: build fields, validate, call the AI, go to result. */
(function () {
  var form = document.getElementById("intake-form");
  var grid = document.getElementById("signals-grid");
  var diseaseSelect = document.getElementById("disease");
  var formError = document.getElementById("form-error");
  var submitBtn = document.getElementById("confirm-btn");

  /* ---------- Build the disease list and the signal fields from config ---------- */

  PainApp.DISEASES.forEach(function (name) {
    var opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    diseaseSelect.appendChild(opt);
  });

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text) node.textContent = text;
    return node;
  }

  PainApp.SIGNALS.forEach(function (s) {
    var field = el("div", { "class": "field" });
    var id = "sig-" + s.key;
    field.appendChild(el("label", { "for": id }, s.label));

    var wrap = el("div", { "class": "input-unit" });
    wrap.appendChild(el("input", {
      id: id, name: s.key, type: "number", inputmode: "decimal", step: "any",
      "aria-describedby": id + "-hint " + id + "-err"
    }));
    wrap.appendChild(el("span", { "class": "unit", "aria-hidden": "true" }, s.unit));
    field.appendChild(wrap);

    field.appendChild(el("p", { "class": "hint", id: id + "-hint" }, "Typical " + s.typical[0] + " to " + s.typical[1] + " " + s.unit));
    var err = el("p", { "class": "error", id: id + "-err", hidden: "" });
    field.appendChild(err);
    grid.appendChild(field);
  });

  /* ---------- Validation ---------- */

  function setError(input, message) {
    var err = document.getElementById(input.id + "-err");
    if (!err) return;
    if (message) {
      input.setAttribute("aria-invalid", "true");
      err.textContent = message;
      err.hidden = false;
    } else {
      input.removeAttribute("aria-invalid");
      err.textContent = "";
      err.hidden = true;
    }
  }

  function validate() {
    var firstInvalid = null;
    function fail(input, msg) { setError(input, msg); if (!firstInvalid) firstInvalid = input; }

    var name = form.elements.patient_name;
    if (!name.value.trim()) fail(name, "Enter the patient's name."); else setError(name, "");

    var age = form.elements.age;
    var ageVal = Number(age.value);
    if (age.value === "" ) fail(age, "Enter the age.");
    else if (!Number.isInteger(ageVal) || ageVal < 0 || ageVal > 120) fail(age, "Enter a whole number from 0 to 120.");
    else setError(age, "");

    if (!diseaseSelect.value) fail(diseaseSelect, "Choose a disease from the list."); else setError(diseaseSelect, "");

    PainApp.SIGNALS.forEach(function (s) {
      var input = form.elements[s.key];
      var raw = input.value.trim();
      var v = Number(raw);
      if (raw === "" || Number.isNaN(v)) fail(input, "Enter the " + (/^[A-Z]{2}/.test(s.label) ? s.label : s.label.toLowerCase()) + ".");
      else if (v < s.min || v > s.max) fail(input, "Must be between " + s.min + " and " + s.max + " (" + s.unit + ").");
      else setError(input, "");
    });

    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  // Clear an error as soon as the doctor edits the field
  form.addEventListener("input", function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute("aria-invalid")) setError(e.target, "");
  });

  /* ---------- Submit ---------- */

  function showFormError(title, body) {
    formError.innerHTML = "";
    var strong = document.createElement("strong");
    strong.textContent = title;
    formError.appendChild(strong);
    var p = document.createElement("p");
    p.textContent = body;
    formError.appendChild(p);
    if (title.indexOf("Cannot reach") === 0) {
      var tip = document.createElement("p");
      tip.innerHTML = "Start the backend with <code>uvicorn server:app</code> from the BACKEND folder, then try again.";
      formError.appendChild(tip);
    }
    formError.hidden = false;
    formError.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function setLoading(isLoading) {
    submitBtn.disabled = isLoading;
    submitBtn.innerHTML = "";
    if (isLoading) {
      var spin = document.createElement("span");
      spin.className = "spinner";
      submitBtn.appendChild(spin);
      submitBtn.appendChild(document.createTextNode("Predicting…"));
    } else {
      submitBtn.textContent = "Confirm and predict pain score";
    }
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    formError.hidden = true;
    if (!validate()) return;

    var signals = {};
    PainApp.SIGNALS.forEach(function (s) { signals[s.key] = Number(form.elements[s.key].value); });

    setLoading(true);
    try {
      var result = await PainApp.predictPain(signals);
      var record = {
        id: String(Date.now()),
        createdAt: new Date().toISOString(),
        patient: {
          name: form.elements.patient_name.value.trim(),
          age: Number(form.elements.age.value),
          disease: diseaseSelect.value
        },
        signals: signals,
        result: result
      };
      PainApp.storage.setLast(record);
      PainApp.storage.addToHistory(record);
      window.location.href = "result.html";
    } catch (err) {
      setLoading(false);
      showFormError(err.code === "UNREACHABLE" ? "Cannot reach the prediction server." : "Prediction failed.", 
                    err.code === "UNREACHABLE" ? "The values were not sent. Nothing has been saved." : err.message);
    }
  });

  form.addEventListener("reset", function () {
    formError.hidden = true;
    Array.prototype.forEach.call(form.querySelectorAll("[aria-invalid]"), function (i) { setError(i, ""); });
  });

  setLoading(false);
})();
