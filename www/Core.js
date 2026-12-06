/* JR6 Gosloto - core logic (parsing + binomial maths). No dependencies. */
(function (root) {
  var POOL = 36, PICK = 5, P = PICK / POOL;

  // ---- binomial maths (log space, safe for n up to a few hundred) ----
  var LF = [0];
  for (var i = 1; i <= 500; i++) LF[i] = LF[i - 1] + Math.log(i);
  function logC(n, k) { return LF[n] - LF[k] - LF[n - k]; }
  function pmf(n, k, p) {
    if (k < 0 || k > n) return 0;
    return Math.exp(logC(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }
  function atLeast(n, k, p) {
    var s = 0;
    for (var j = k; j <= n; j++) s += pmf(n, j, p);
    return Math.min(1, s);
  }

  // ---- parsing ----
  function htmlToText(h) {
    return String(h)
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(td|tr|div|p|li|th|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, '\n')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&');
  }

  // Finds blocks like:  06.12.2026 Sunday 05:45 (171167)  then 6 numbers
  // (5 main balls + 1 extra value). Only the 5 main balls are used.
  function parseDraws(raw) {
    var text = htmlToText(raw);
    var re = /(\d{2})\.(\d{2})\.(\d{4})\D{0,40}?(\d{1,2}):(\d{2})\D{0,25}?\((\d+)\)\s+((?:\d{1,2}\s+){5}\d{1,2})(?!\d)/g;
    var m, seen = {}, out = [];
    while ((m = re.exec(text))) {
      var id = +m[6];
      if (seen[id]) continue;
      seen[id] = 1;
      var nums = m[7].trim().split(/\s+/).map(Number);
      var main = nums.slice(0, 5);
      if (main.some(function (x) { return x < 1 || x > POOL; })) continue;
      out.push({
        id: id,
        date: m[3] + '-' + m[2] + '-' + m[1],
        time: ('0' + m[4]).slice(-2) + ':' + m[5],
        balls: main,
        extra: nums[5]
      });
    }
    out.sort(function (a, b) { return b.id - a.id; });
    return out;
  }

  // "Today" = the calendar day of the newest draw (so no timezone guessing).
  function analyze(draws) {
    if (!draws.length) return null;
    var day = draws[0].date;
    var today = draws.filter(function (d) { return d.date === day; });
    var n = today.length;
    var counts = [];
    for (var b = 0; b <= POOL; b++) counts[b] = 0;
    today.forEach(function (d) { d.balls.forEach(function (b) { counts[b]++; }); });
    var rows = [];
    for (var ball = 1; ball <= POOL; ball++) {
      var k = counts[ball];
      rows.push({
        ball: ball, k: k, n: n,
        exact: pmf(n, k, P) * 100,
        atLeast: atLeast(n, k, P) * 100
      });
    }
    var ranked = rows.slice().sort(function (a, b) { return b.k - a.k || a.ball - b.ball; });
    var earliest = today[today.length - 1].time;
    return {
      day: day, n: n, today: today, rows: rows,
      hot: ranked.slice(0, 3),
      expected: n * P,
      partial: earliest > '00:20',
      earliest: earliest
    };
  }

  var api = { POOL: POOL, PICK: PICK, P: P, pmf: pmf, atLeast: atLeast, parseDraws: parseDraws, analyze: analyze };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JR6 = api;
})(typeof window !== 'undefined' ? window : this);
