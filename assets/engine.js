(function (root) {
  'use strict';
  var R_BASE = 35000.0, K_BASE = 120.0, PI_TWO = 2.0 * Math.PI;

  function moliang_shu(eps) {
    var v = Math.min(Math.abs(eps), 0.02);
    return R_BASE * Math.exp(-K_BASE * v);
  }
  function zaizai_ji(t) {
    var a = 0.155 * Math.sin(PI_TWO * t / 1800.0 + 0.35);
    var b = 0.068 * Math.sin(PI_TWO * t / 413.0 + 0.9);
    var c = 0.037 * Math.sin(PI_TWO * t / 97.0 + 1.7);
    return 1.0 + a + b + c;
  }
  function zaizai_li(t, sj) {
    var v = zaizai_ji(t);
    for (var i = 0; i < sj.length; i++) {
      var t0 = sj[i][0], amp = sj[i][1], wid = sj[i][2], kind = sj[i][3];
      var z = (t - t0) / wid;
      if (z > -6.0 && z < 6.0) {
        if (kind === 1) v += amp * Math.exp(-z * z);
        else v += amp * Math.exp(-z * z) * Math.sin(PI_TWO * (t - t0) / 2.7);
      }
    }
    return v;
  }
  function sunshang_zhi(t, d0, rate, sj) {
    var d = d0 + rate * t;
    for (var i = 0; i < sj.length; i++) {
      var t0 = sj[i][0], wid = sj[i][2], kind = sj[i][3];
      if (t > t0 - 2.0 * wid) {
        if (kind === 1) d += 0.016 / (1.0 + Math.exp(-(t - t0) / 26.0));
        else d += 0.028 / (1.0 + Math.exp(-(t - t0) / 13.0));
      }
    }
    return Math.min(Math.max(d, 0.0), 0.96);
  }
  function tongdao_xinhao(t, qd, sj, pos) {
    if (pos === undefined) pos = 0.5;
    var p = zaizai_li(t, sj);
    var d = sunshang_zhi(t, qd.d0, qd.rate, sj);
    var eps = 1.18e-4 * p * (1.0 + 0.22 * (pos - 0.5)) + 2.4e-4 * d * p;
    var mue = eps * 1e6, fk = 0.0;
    if (mue > 170.0) fk = (mue - 170.0) * 0.00155 * (1.0 + 0.55 * d) * (1.0 + 0.25 * (pos - 0.5));
    var hy = (0.155 + 0.60 * d) * p * p * (0.86 + 0.28 * pos);
    var h = 0.6;
    var jsd = (zaizai_li(t + h, sj) - zaizai_li(t - h, sj)) / (2.0 * h) * 0.115 * (1.0 + 0.35 * d);
    return [eps, fk, hy, jsd, d];
  }
  function shengcheng_shuju(qd, t0, dt, n, sj) {
    var xl = [];
    for (var i = 0; i < n; i++) {
      var t = t0 + i * dt, v = tongdao_xinhao(t, qd, sj, 0.5);
      xl.push([t, v[0], v[1], v[2], v[3], v[4]]);
    }
    return xl;
  }
  function jun_zhi(sj) {
    if (!sj.length) return 0.0;
    var s = 0.0;
    for (var i = 0; i < sj.length; i++) s += sj[i];
    return s / sj.length;
  }
  function zhong_wei(sj) {
    var n = sj.length;
    if (!n) return 0.0;
    var t = sj.slice().sort(function (a, b) { return a - b; });
    if (n % 2 === 1) return t[(n - 1) / 2];
    return (t[n / 2 - 1] + t[n / 2]) / 2.0;
  }
  function lvbo_jun(sj, k) {
    var n = sj.length, b = [];
    if (!n) return b;
    if (k < 3) k = 3;
    if (k % 2 === 0) k += 1;
    var h = Math.floor(k / 2);
    for (var i = 0; i < n; i++) {
      var lo = Math.max(0, i - h), hi = Math.min(n, i + h + 1), s = 0.0;
      for (var j = lo; j < hi; j++) s += sj[j];
      b.push(s / (hi - lo));
    }
    return b;
  }
  function lvbo_zhong(sj, k) {
    var n = sj.length, b = [];
    if (!n) return b;
    if (k < 3) k = 3;
    if (k % 2 === 0) k += 1;
    var h = Math.floor(k / 2);
    for (var i = 0; i < n; i++) {
      var lo = Math.max(0, i - h), hi = Math.min(n, i + h + 1);
      var w = sj.slice(lo, hi).sort(function (a, b) { return a - b; });
      b.push(w[Math.floor(w.length / 2)]);
    }
    return b;
  }
  function fang_cha(sj) {
    if (sj.length < 2) return 0.0;
    var m = jun_zhi(sj), s = 0.0;
    for (var i = 0; i < sj.length; i++) { var k = sj[i] - m; s += k * k; }
    return s / (sj.length - 1);
  }
  function xin_zao(yuan, lv) {
    if (yuan.length < 2) return 0.0;
    var s1 = 0.0, s2 = 0.0;
    for (var i = 0; i < yuan.length; i++) {
      s1 += lv[i] * lv[i];
      var k = yuan[i] - lv[i];
      s2 += k * k;
    }
    if (s2 < 1e-15) s2 = 1e-15;
    if (s1 < 1e-15) return 0.0;
    return 10.0 * Math.log(s1 / s2) / Math.LN10;
  }
  function yichang_zhi(sj, beta) {
    if (beta === undefined) beta = 3.0;
    if (!sj.length) return [];
    var z = zhong_wei(sj), p = [];
    for (var i = 0; i < sj.length; i++) p.push(Math.abs(sj[i] - z));
    var mad = zhong_wei(p);
    if (mad < 1e-12) mad = 1e-12;
    var sc = 1.4826 * mad, idx = [];
    for (var k = 0; k < sj.length; k++) if (Math.abs(sj[k] - z) > beta * sc) idx.push(k);
    return idx;
  }
  function zi_shiying(jsd, hy, t1, t2, t3) {
    if (t1 === undefined) t1 = 0.08;
    if (t2 === undefined) t2 = 0.25;
    if (t3 === undefined) t3 = 0.06;
    var lv = [], pl = [], acc = 0.0;
    for (var i = 0; i < jsd.length; i++) {
      var j = Math.abs(jsd[i]);
      if (i > 0) acc += Math.abs(hy[i] - hy[i - 1]);
      if (j > t2 && acc > t3) { lv.push(2); pl.push(100); }
      else if (j > t1) { lv.push(1); pl.push(10); }
      else { lv.push(0); pl.push(1); }
    }
    return { lv: lv, pl: pl };
  }
  function te_zheng(eps, fk, hy, jsd) {
    var mue = eps * 1e6, q = 0.0;
    if (eps > 1e-12) q = (1.1130e7 - hy / (eps * eps)) * 1e-7;
    if (q < 0.0) q = 0.0;
    return [1.0, mue / 300.0, fk / 0.08, hy / 0.6, Math.abs(jsd) / 0.15, q];
  }
  function R_B_I(d) {
    var up = 0.155 + 0.60 * d, dn = 1.18e-4 + 2.4e-4 * d;
    return up / (dn * dn);
  }
  function solve(A, b) {
    var n = b.length, M = [], i, j, k;
    for (i = 0; i < n; i++) M.push(A[i].slice().concat([b[i]]));
    for (i = 0; i < n; i++) {
      var piv = i;
      for (j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[piv][i])) piv = j;
      if (Math.abs(M[piv][i]) < 1e-15) throw new Error('singular');
      var tmp = M[i]; M[i] = M[piv]; M[piv] = tmp;
      for (j = i + 1; j < n; j++) {
        var f = M[j][i] / M[i][i];
        for (k = i; k <= n; k++) M[j][k] -= f * M[i][k];
      }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) {
      var s = M[i][n];
      for (k = i + 1; k < n; k++) s -= M[i][k] * x[k];
      x[i] = s / M[i][i];
    }
    return x;
  }
  function YB(n) {
    if (n === undefined) n = 180;
    var X = [], y = [], ph = [];
    for (var i = 0; i < n; i++) {
      var d = 0.03 + 0.89 * i / (n - 1);
      var p = 0.85 + 0.35 * Math.sin(i * 0.37 + 0.2);
      var eps = 1.18e-4 * p + 2.4e-4 * d * p, mue = eps * 1e6, fk = 0.0;
      if (mue > 170.0) fk = (mue - 170.0) * 0.00155 * (1.0 + 0.55 * d);
      var hy = (0.155 + 0.60 * d) * p * p;
      var jsd = 0.115 * p * Math.sin(i * 0.21);
      X.push(te_zheng(eps, fk, hy, jsd)); y.push(d); ph.push(d);
    }
    return { X: X, y: y, ph: ph };
  }
  var HQ = null;
  function mo_xing() {
    if (HQ) return HQ;
    var d = YB(180), X = d.X, y = d.y, n = y.length, k = 6, i, j, l;
    var A = [], B = [];
    for (i = 0; i < k; i++) { A.push(new Array(k).fill(0)); B.push(0); }
    for (i = 0; i < n; i++) {
      for (j = 0; j < k; j++) {
        B[j] += X[i][j] * y[i] + 0.16 * X[i][j] * y[i];
        for (l = 0; l < k; l++) A[j][l] += X[i][j] * X[i][l];
      }
    }
    var A2 = [], mu = 0.16;
    for (i = 0; i < k; i++) {
      A2.push(A[i].slice());
      for (j = 0; j < k; j++) A2[i][j] = A[i][j] * (1 + mu) + (i === j ? 0.008 : 0);
    }
    var w = solve(A2, B);
    var s = 0.0;
    for (i = 0; i < n; i++) {
      var v = 0.0;
      for (j = 0; j < k; j++) v += w[j] * X[i][j];
      s += (v - y[i]) * (v - y[i]);
    }
    HQ = { coef: w, mu: mu, rmse: Math.sqrt(s / n) };
    return HQ;
  }
  function wuli_pg(eps, base, hy) {
    if (eps <= 1e-12) return 0.0;
    var r = hy / (eps * eps), flo = R_B_I(0.0), fhi = R_B_I(0.96);
    if (r >= flo) return 0.0;
    if (r <= fhi) return 0.96;
    var lo = 0.0, hi = 0.96;
    for (var i = 0; i < 44; i++) {
      var mid = (lo + hi) / 2.0;
      if (R_B_I(mid) > r) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2.0;
  }
  function ji_hua_ban(yuan) {
    if (!yuan.length) return 0.0;
    var w = yuan.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(w.length * 0.12);
    if (m < 6) m = 6;
    if (m > w.length) m = w.length;
    var s = 0.0;
    for (var i = 0; i < m; i++) s += w[i];
    return s / m;
  }
  function ping_gu(xl, qz) {
    if (qz === undefined) qz = 0.3;
    if (!xl || !xl.length) return null;
    var w = mo_xing().coef, epsl = [], i, j;
    for (i = 0; i < xl.length; i++) epsl.push(xl[i][1]);
    var base = ji_hua_ban(epsl);
    if (base < 1e-12) base = 1e-12;
    var ds = [], dds = [], dps = [];
    for (i = 0; i < xl.length; i++) {
      var it = xl[i], f = te_zheng(it[1], it[2], it[3], it[4]), v = 0.0;
      for (j = 0; j < w.length; j++) v += w[j] * f[j];
      var dp = wuli_pg(it[1], base, it[3]);
      var d = (1.0 - qz) * v + qz * dp;
      if (d < 0.0) d = 0.0;
      if (d > 0.985) d = 0.985;
      ds.push(d); dds.push(v); dps.push(dp);
    }
    var sm = lvbo_jun(ds, 5), wc = 0.0;
    for (i = 0; i < ds.length; i++) { var k = dds[i] - dps[i]; wc += k * k; }
    wc = Math.sqrt(wc / ds.length);
    return { ds: sm, raw: ds, data: dds, phys: dps, base: base, wucha: wc, coef: w };
  }
  function qu_shi(sj, dt, n) {
    if (dt === undefined) dt = 300.0;
    if (n === undefined) n = 72;
    var m = sj.length;
    if (m < 5) return { slope: 0.0, acc: 0.0 };
    if (n > m) n = m;
    var st = m - n, xs = [], ys = [], i;
    for (i = st; i < m; i++) { xs.push((i - st) * dt / 86400.0); ys.push(sj[i]); }
    var nn = xs.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (i = 0; i < nn; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; }
    var fm = nn * sxx - sx * sx, slope = 0.0;
    if (Math.abs(fm) > 1e-12) slope = (nn * sxy - sx * sy) / fm;
    var A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
    for (i = 0; i < nn; i++) {
      var x = xs[i], y = ys[i];
      A[0][0] += 1; A[0][1] += x; A[0][2] += x * x; A[1][1] += x * x; A[1][2] += x * x * x; A[2][2] += x * x * x * x;
      b[0] += y; b[1] += y * x; b[2] += y * x * x;
    }
    A[1][0] = A[0][1]; A[2][0] = A[0][2]; A[2][1] = A[1][2];
    var acc = 0.0;
    try { acc = 2.0 * solve(A, b)[2]; } catch (e) {}
    return { slope: slope, acc: acc };
  }
  function deng_ji(d, slope, acc, b1, b2, b3, xz) {
    if (b1 === undefined) b1 = 0.2;
    if (b2 === undefined) b2 = 0.4;
    if (b3 === undefined) b3 = 0.7;
    if (xz === undefined) xz = 0.06;
    var dj = 1;
    if (d >= b3) dj = 4; else if (d >= b2) dj = 3; else if (d >= b1) dj = 2;
    if (slope > xz && acc > 0.0) dj += 1;
    if (dj > 4) dj = 4;
    return dj;
  }
  function dengji_zi(dj) { return dj === 1 ? '正常' : (dj === 2 ? '轻微损伤' : (dj === 3 ? '中等退化' : '严重劣化')); }
  function jian_yi(dj) {
    if (dj === 1) return '按季度复测，维持常态采样，关注滑移累计量';
    if (dj === 2) return '加密至每日复核，重点监视墩底界面滑移与裂缝宽度';
    if (dj === 3) return '启动专项检测，缩短优化周期至3天，准备界面补强方案';
    return '立即限制通行并组织应急检测，启动界面加固与更换评估';
  }
  function ying_li(eps, d) { return (1.0 - d) * moliang_shu(eps) * eps; }

  root.ECC = {
    moliang_shu: moliang_shu, ying_li: ying_li, zaizai_ji: zaizai_ji, zaizai_li: zaizai_li,
    sunshang_zhi: sunshang_zhi, tongdao_xinhao: tongdao_xinhao, shengcheng_shuju: shengcheng_shuju,
    jun_zhi: jun_zhi, zhong_wei: zhong_wei, lvbo_jun: lvbo_jun, lvbo_zhong: lvbo_zhong,
    fang_cha: fang_cha, xin_zao: xin_zao, yichang_zhi: yichang_zhi,
    zi_shiying: zi_shiying, te_zheng: te_zheng, mo_xing: mo_xing, wuli_pg: wuli_pg,
    ji_hua_ban: ji_hua_ban, ping_gu: ping_gu, qu_shi: qu_shi, deng_ji: deng_ji,
    dengji_zi: dengji_zi, jian_yi: jian_yi, solve: solve
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ECC;
})(typeof window !== 'undefined' ? window : global);
