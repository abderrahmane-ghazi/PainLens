/* api.js – talks to the backend. The only place that calls fetch(). */
(function () {
  function describeValidationErrors(detail) {
    // FastAPI returns a list of {loc, msg} for invalid input
    if (!Array.isArray(detail)) return typeof detail === "string" ? detail : "The server rejected the values.";
    return detail
      .map(function (d) {
        var field = d.loc && d.loc.length ? d.loc[d.loc.length - 1] : "value";
        return field + ": " + d.msg;
      })
      .join("; ");
  }

  async function predictPain(signals) {
    var response;
    try {
      response = await fetch(PainApp.API_BASE + "/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(signals)
      });
    } catch (networkError) {
      var err = new Error("Cannot reach the prediction server.");
      err.code = "UNREACHABLE";
      throw err;
    }

    if (!response.ok) {
      var detail = null;
      try { detail = (await response.json()).detail; } catch (_) { /* not JSON */ }
      var failure = new Error(
        response.status === 422
          ? "Some values were rejected. " + describeValidationErrors(detail)
          : "The server returned an error (" + response.status + ")."
      );
      failure.code = "SERVER_ERROR";
      throw failure;
    }
    return response.json(); // { pain_score: 6.43, rounded: 6 }
  }

  PainApp.predictPain = predictPain;
})();
