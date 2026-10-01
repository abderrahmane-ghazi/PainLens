/* history.js – lists past assessments saved in this browser. */
(function () {
  var body = document.getElementById("history-body");
  var tableWrap = document.getElementById("history-table");
  var empty = document.getElementById("history-empty");
  var clearBtn = document.getElementById("clear-btn");
  var count = document.getElementById("history-count");

  function render() {
    var list = PainApp.storage.getHistory();
    body.innerHTML = "";
    var has = list.length > 0;
    tableWrap.hidden = !has;
    empty.hidden = has;
    clearBtn.hidden = !has;
    count.textContent = has ? list.length + (list.length === 1 ? " assessment" : " assessments") : "";

    list.forEach(function (r) {
      var tr = document.createElement("tr");

      function cell(text, cls) {
        var td = document.createElement("td");
        if (cls) td.className = cls;
        td.textContent = text;
        tr.appendChild(td);
        return td;
      }

      cell(new Date(r.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }));
      cell(r.patient.name);
      cell(String(r.patient.age), "num");
      cell(r.patient.disease);

      var tdScore = document.createElement("td");
      var pill = document.createElement("span");
      pill.className = "pill";
      pill.textContent = r.result.rounded;
      var bg = PainApp.scoreColor(r.result.pain_score);
      pill.style.background = bg;
      var rgb = bg.match(/\d+/g).map(Number);
      var luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
      pill.style.color = luminance > 0.55 ? "#0f2a30" : "#ffffff";
      pill.title = r.result.pain_score.toFixed(2) + " / 10";
      tdScore.appendChild(pill);
      tr.appendChild(tdScore);

      var tdAct = document.createElement("td");
      tdAct.className = "num";
      var view = document.createElement("a");
      view.className = "btn btn-secondary btn-small";
      view.href = "result.html?id=" + encodeURIComponent(r.id);
      view.textContent = "View";
      var del = document.createElement("button");
      del.type = "button";
      del.className = "btn btn-danger btn-small";
      del.style.marginLeft = "0.4rem";
      del.textContent = "Delete";
      del.setAttribute("aria-label", "Delete assessment for " + r.patient.name);
      del.addEventListener("click", function () {
        PainApp.storage.removeFromHistory(r.id);
        render();
      });
      tdAct.appendChild(view);
      tdAct.appendChild(del);
      tr.appendChild(tdAct);

      body.appendChild(tr);
    });
  }

  clearBtn.addEventListener("click", function () {
    if (window.confirm("Delete every saved assessment from this browser? This cannot be undone.")) {
      PainApp.storage.clearHistory();
      render();
    }
  });

  render();
})();
