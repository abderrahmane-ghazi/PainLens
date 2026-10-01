/* storage.js – keeps the latest result and a local history in this browser only. */
(function () {
  var LAST_KEY = "painscore.last";
  var HISTORY_KEY = "painscore.history";

  function read(store, key, fallback) {
    try {
      var raw = store.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function write(store, key, value) {
    try { store.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
  }

  PainApp.storage = {
    setLast: function (record) { write(sessionStorage, LAST_KEY, record); },
    getLast: function () { return read(sessionStorage, LAST_KEY, null); },

    getHistory: function () { return read(localStorage, HISTORY_KEY, []); },
    addToHistory: function (record) {
      var list = this.getHistory();
      list.unshift(record);
      return write(localStorage, HISTORY_KEY, list);
    },
    removeFromHistory: function (id) {
      write(localStorage, HISTORY_KEY, this.getHistory().filter(function (r) { return r.id !== id; }));
    },
    clearHistory: function () { write(localStorage, HISTORY_KEY, []); }
  };
})();
