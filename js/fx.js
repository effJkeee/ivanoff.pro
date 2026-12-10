/* ivanoff.pro — живой фон: частицы на видеокарте (WebGL, без библиотек).
   Частицы складываются в пиктограммы по смыслу блока (атрибут data-fx на секции): касса, CRM и банк
   несут деньги ассистенту; таблица, «не сходится», проверка зарплат и потерянная задача — в блоке боли;
   вопрос и ответ цифрами — у чата; документ «План», который заполняется по шагам; столбцы года у цены;
   самолётик у формы. Кадры блока сменяются сами или по действию на странице (IV.fxFrame).
   Рисунки — ниже, в SCENES; полёт, течение и поворот за мышью — в шейдере. */
(function () {
  "use strict";
  var IV = window.IV, reduce = IV.reduce, root = IV.root;
  var cv = document.getElementById("fx");
  if (!cv) return;
  var gl = null;
  try { gl = cv.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: "high-performance" }); } catch (e) {}
  if (!gl) { root.classList.add("no-gl"); return; }

  var small = matchMedia("(max-width: 899.98px)");
  var N = small.matches ? 7000 : 17000;

  var VS = [
    "attribute vec3 aFrom; attribute vec3 aTo; attribute vec3 aFlow; attribute vec4 aMeta; attribute float aColFrom;",
    "uniform float uMix, uTime, uAspect, uAlpha, uPx, uSpin; uniform vec2 uPtr, uOff;",
    "varying vec4 vCol;",
    "vec3 pal(float c) {",
    "  vec3 blue = vec3(.30, .50, 1.0), white = vec3(.92, .95, 1.0), amber = vec3(1.0, .66, .16), dim = vec3(.42, .47, .66);",
    "  vec3 r = mix(blue, white, step(.5, c)); r = mix(r, amber, step(1.5, c)); return mix(r, dim, step(2.5, c));",
    "}",
    "void main() {",
    "  float s = aMeta.x;",
    "  float t = smoothstep(s * .55, s * .55 + .45, uMix);",
    "  vec3 p = mix(aFrom, aTo + vec3(uOff, 0.) * aMeta.z, t);",
    "  float burst = sin(t * 3.14159);",
    "  p += (vec3(fract(s * 91.7), fract(s * 37.3), fract(s * 53.9)) - .5) * burst * .8;",
    "  float ph = fract(uTime * .11 + s * 7.);",
    "  float fl = step(.0001, dot(aFlow, aFlow));",
    "  p += aFlow * (ph - .5) * t;",
    "  p += .012 * vec3(sin(uTime * .9 + s * 40.), cos(uTime * .7 + s * 31.), sin(uTime * .5 + s * 17.));",
    "  float a = uSpin + uPtr.x * .14; float cs = cos(a), sn = sin(a);",
    "  p = vec3(p.x * cs + p.z * sn, p.y + uPtr.y * .05, -p.x * sn + p.z * cs);",
    "  float k = 3. / max(.4, 3. - p.z);",
    "  gl_Position = vec4(p.x * k / uAspect, p.y * k, 0., 1.);",
    "  gl_PointSize = uPx * aMeta.w * k * (.65 + .7 * fract(s * 13.));",
    "  vec3 c = mix(pal(aColFrom), pal(aMeta.y), t);",
    "  float fade = mix(1., sin(ph * 3.14159), fl * t);",
    "  float soft = mix(1., .5, step(2.5, aMeta.y) * t);",
    "  vCol = vec4(c, uAlpha * fade * soft * clamp(k, .35, 1.5));",
    "}"
  ].join("\n");
  var FS = [
    "precision mediump float; varying vec4 vCol;",
    "void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d); gl_FragColor = vec4(vCol.rgb, vCol.a * a * a); }"
  ].join("\n");

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  try {
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { root.classList.add("no-gl"); if (window.console) console.warn("fx:", e.message); return; }
  gl.useProgram(prog);
  root.classList.add("has-gl");

  var U = {};
  ["uMix", "uTime", "uAspect", "uAlpha", "uPx", "uSpin", "uPtr", "uOff"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  /* случайные числа частицы: одни и те же для всех фигур, поэтому частица «помнит себя» */
  var R = new Float32Array(N * 3), i;
  for (i = 0; i < N * 3; i++) R[i] = Math.random();
  var from = new Float32Array(N * 3), to = new Float32Array(N * 3), flow = new Float32Array(N * 3);
  var meta = new Float32Array(N * 4), colFrom = new Float32Array(N);
  for (i = 0; i < N; i++) meta[i * 4] = R[i * 3] * 0.97 + (i % 7) * 0.004;

  function buf(name, size, data) {
    var b = gl.createBuffer(), loc = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return b;
  }
  var bFrom = buf("aFrom", 3, from), bTo = buf("aTo", 3, to), bFlow = buf("aFlow", 3, flow);
  var bMeta = buf("aMeta", 4, meta), bCol = buf("aColFrom", 1, colFrom);
  function push(b, data) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); }

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(0, 0, 0, 0);

  /* ---------- Пиктограммы ----------
     Каждая картинка рисуется линиями на скрытом холсте 256×256; точки рисунка становятся местами частиц.
     Цвет линии — цвет частиц: белый — бизнес и его вещи, синий — ассистент и то, что сработало,
     жёлтый — потери и ручная работа. У блока несколько картинок-кадров: они сменяют друг друга сами
     или по действию на странице (пункт боли, вопрос в чате, шаг после заявки). */
  var CW = "#ffffff", CB = "#4c7dff", CA = "#ffb224";
  var pad = document.createElement("canvas");
  pad.width = pad.height = 256;
  var c = pad.getContext("2d", { willReadFrequently: true });
  function pen(col, w) { c.strokeStyle = c.fillStyle = col || CW; c.lineWidth = w || 5; c.lineCap = "round"; c.lineJoin = "round"; }
  function ln() { c.beginPath(); c.moveTo(arguments[0], arguments[1]); for (var i = 2; i < arguments.length; i += 2) c.lineTo(arguments[i], arguments[i + 1]); c.stroke(); }
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.stroke(); }
  function ci(x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); if (fill) c.fill(); else c.stroke(); }
  function tx(s, x, y, size) { c.font = "800 " + size + "px Unbounded, Onest, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s, x, y); }
  function check(x, y, s) { ln(x - s, y, x - s * 0.3, y + s * 0.7, x + s, y - s * 0.7); }
  function cross(x, y, s) { ln(x - s, y - s, x + s, y + s); ln(x + s, y - s, x - s, y + s); }
  function robot(x, y, s) { /* ассистент: голова с антенной */
    rr(x - s, y - s * 0.7, s * 2, s * 1.5, s * 0.3); ci(x - s * 0.42, y, s * 0.14, 1); ci(x + s * 0.42, y, s * 0.14, 1);
    ln(x, y - s * 0.7, x, y - s * 1.1); ci(x, y - s * 1.2, s * 0.1, 1);
    ln(x - s * 1.25, y - s * 0.1, x - s * 1.25, y + s * 0.3); ln(x + s * 1.25, y - s * 0.1, x + s * 1.25, y + s * 0.3);
  }
  function bubble(x, y, w, h) { rr(x, y, w, h, 14); ln(x + 18, y + h, x + 12, y + h + 16, x + 36, y + h); }
  function doc(x, y, w, h, n) { rr(x, y, w, h, 10); for (var i = 0; i < n; i++) ln(x + 14, y + 22 + i * 18, x + w - 14 - (i % 2) * 22, y + 22 + i * 18); }
  function table(x, y, w, h, rows, cols) { var i; rr(x, y, w, h, 8); for (i = 1; i < rows; i++) ln(x, y + h * i / rows, x + w, y + h * i / rows); for (i = 1; i < cols; i++) ln(x + w * i / cols, y, x + w * i / cols, y + h); }
  function person(x, y, s) { ci(x, y - s * 0.55, s * 0.38); c.beginPath(); c.arc(x, y + s * 0.75, s * 0.75, 3.1416, 0); c.stroke(); }
  function phone(x, y, w, h) { rr(x, y, w, h, 16); ln(x + w / 2 - 10, y + 12, x + w / 2 + 10, y + 12); }
  function plane(x, y, s) { ln(x - s, y + s * 0.1, x + s, y - s * 0.8, x + s * 0.1, y + s, x - s * 0.15, y + s * 0.35, x - s, y + s * 0.1); ln(x - s * 0.15, y + s * 0.35, x + s, y - s * 0.8); }
  function sources() { /* касса (чек), CRM (карточка клиента), банк */
    pen(CW, 4);
    rr(18, 34, 44, 50, 6); ln(28, 50, 52, 50); ln(28, 62, 52, 62);
    rr(14, 106, 52, 38, 6); ci(30, 122, 6); ln(44, 118, 58, 118); ln(44, 130, 58, 130);
    ln(14, 190, 40, 172, 66, 190); ln(22, 198, 22, 222); ln(40, 198, 40, 222); ln(58, 198, 58, 222); ln(12, 230, 68, 230);
  }
  function agents(swap) { /* восемь проверок вокруг ассистента */
    pen(CB, 5); robot(128, 132, 28);
    for (var k = 0; k < 8; k++) {
      var a = k / 8 * 6.2832 + 0.39, x = 128 + Math.cos(a) * 96, y = 128 + Math.sin(a) * 96;
      pen(CW, 2); ln(128 + Math.cos(a) * 52, 128 + Math.sin(a) * 52, 128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80);
      pen((k % 2 === 0) === !swap ? CB : CW, 4); ci(x, y, 13);
    }
  }
  function planDoc(n) { /* документ «План»: строка на каждый шаг, в конце галочка */
    return function () {
      pen(CW, 5); rr(56, 22, 144, 212, 12);
      pen(CW, 7); ln(78, 52, 142, 52);
      pen(CW, 4); for (var i = 0; i < Math.min(n, 4); i++) ln(78, 86 + i * 26, 178 - (i % 2) * 26, 86 + i * 26);
      if (n >= 5) { pen(CB, 9); check(128, 200, 18); }
    };
  }

  var SCENES = {
    hero: [
      function () { sources(); pen(CW); tx("₽", 100, 60, 34); tx("₽", 104, 126, 34); tx("₽", 100, 206, 34); pen(CB, 5); robot(192, 130, 38); },
      function () { /* деньги сами идут к ассистенту */
        sources(); pen(CW, 3); ln(72, 60, 138, 110); ln(74, 126, 138, 130); ln(76, 204, 138, 150);
        pen(CB); tx("₽", 120, 86, 30); tx("₽", 112, 130, 30); tx("₽", 120, 176, 30); pen(CB, 6); robot(198, 130, 42);
      },
      function () { /* и он сам пишет владельцу: всё сошлось */
        pen(CB, 5); robot(70, 176, 38); pen(CW, 5); bubble(100, 40, 138, 86);
        pen(CB, 8); check(138, 84, 15); pen(CW, 4); ln(168, 72, 220, 72); ln(168, 94, 204, 94);
      }
    ],
    pain: [
      function () { /* учёт руками, в таблице: владелец сам вбивает числа */
        pen(CW, 4); table(36, 46, 184, 132, 4, 3); pen(CA, 5); rr(100, 82, 56, 28, 3);
        ln(170, 150, 214, 200); ln(170, 150, 170, 184); ln(170, 150, 204, 152);
      },
      function () { /* сверяют руками: продано и пришло не сходятся */
        pen(CW, 4); doc(20, 60, 78, 124, 5); doc(158, 60, 78, 124, 5); pen(CA, 7); ln(112, 110, 144, 110); ln(112, 134, 144, 134); ln(140, 94, 116, 150);
      },
      function () { /* зарплаты перепроверяют лично: каждого по очереди */
        pen(CW, 4); person(58, 104, 26); person(128, 104, 26); person(198, 104, 26);
        pen(CW); tx("₽", 58, 178, 24); tx("₽", 198, 178, 24); pen(CA); tx("₽", 128, 178, 24);
        pen(CA, 5); ci(128, 178, 24); ln(146, 196, 166, 218);
      },
      function () { /* задачи уходят в чаты: одна под остальными потерялась */
        pen(CW, 4); bubble(34, 26, 150, 42); bubble(72, 92, 150, 42); pen(CA, 4); bubble(34, 160, 150, 42); cross(109, 181, 9);
      }
    ],
    ask: [
      function () { pen(CW, 5); bubble(54, 36, 150, 112); pen(CW); tx("?", 129, 94, 76); pen(CB, 4); robot(206, 208, 24); },
      function () { /* ответ цифрами */
        pen(CB, 5); bubble(46, 32, 172, 126);
        pen(CB, 11); ln(80, 136, 80, 112); ln(108, 136, 108, 92); ln(136, 136, 136, 104); ln(164, 136, 164, 70);
        pen(CW); tx("₽", 194, 118, 28); pen(CB, 4); robot(206, 212, 22);
      }
    ],
    caps: [
      function () { /* находит утечки */ pen(CA); tx("₽", 110, 114, 84); pen(CW, 6); ci(110, 110, 64); ln(158, 158, 216, 216); },
      function () { /* где заработать больше */
        pen(CW, 4); ln(40, 40, 40, 212, 222, 212); pen(CB, 7); ln(58, 182, 104, 140, 140, 160, 204, 70); ln(204, 70, 174, 72); ln(204, 70, 202, 100);
      },
      function () { /* что снимет с вас */
        for (var i = 0; i < 3; i++) { pen(CW, 5); rr(40, 44 + i * 62, 38, 38, 8); ln(98, 63 + i * 62, 212 - i * 20, 63 + i * 62); pen(CB, 6); check(59, 63 + i * 62, 9); }
      }
    ],
    agents: [
      function () { agents(false); },
      function () { agents(true); },
      function () { /* сводка, которая приходит утром */
        pen(CW, 5); rr(58, 30, 140, 196, 12);
        pen(CB, 11); ln(90, 150, 90, 122); ln(116, 150, 116, 96); ln(142, 150, 142, 110); ln(168, 150, 168, 74);
        pen(CW, 4); ln(84, 178, 172, 178); ln(84, 198, 150, 198);
      }
    ],
    bot: [
      function () { /* учитель отменяет занятие кнопкой в телефоне */ pen(CW, 5); phone(84, 22, 88, 212); pen(CW, 4); ln(100, 70, 156, 70); ln(100, 92, 140, 92); pen(CA, 5); rr(100, 152, 56, 28, 12); },
      function () { /* руководитель подтверждает */ pen(CW, 5); phone(84, 22, 88, 212); pen(CB, 9); check(128, 122, 24); },
      function () { /* расписание на сайте обновилось само */
        pen(CW, 4); rr(40, 34, 176, 24, 8); table(40, 62, 176, 152, 4, 5); pen(CA, 5); cross(128, 119, 9); pen(CB, 6); check(198, 195, 8);
      }
    ],
    plan: [0, 1, 2, 3, 4, 5].map(planDoc),
    guard: [
      function () { /* щит */
        pen(CW, 6); c.beginPath(); c.moveTo(128, 26); c.lineTo(204, 54); c.lineTo(204, 126); c.quadraticCurveTo(204, 196, 128, 232); c.quadraticCurveTo(52, 196, 52, 126); c.lineTo(52, 54); c.closePath(); c.stroke();
        pen(CB, 10); check(128, 128, 28);
      },
      function () { /* ключи и доступы остаются у вас */ pen(CW, 6); ci(82, 128, 36); ci(82, 128, 9, 1); ln(118, 128, 218, 128); ln(184, 128, 184, 156); ln(208, 128, 208, 150); },
      function () { /* сломалось — чиню */
        pen(CW, 6); c.beginPath(); c.arc(128, 128, 76, -1.1, 4.1); c.stroke(); ln(162, 60, 166, 34); ln(162, 60, 188, 62);
        pen(CB, 10); check(128, 130, 26);
      }
    ],
    svc: [
      function () { /* две программы соединены */
        pen(CW, 5); rr(22, 88, 82, 82, 14); rr(152, 88, 82, 82, 14);
        pen(CB, 5); ln(112, 112, 144, 112); ln(134, 102, 144, 112, 134, 122); ln(144, 146, 112, 146); ln(122, 136, 112, 146, 122, 156);
      },
      function () { /* бот отвечает на частые вопросы */ pen(CW, 5); bubble(28, 38, 124, 60); pen(CW); tx("?", 90, 70, 36); pen(CB, 5); bubble(104, 138, 124, 60); pen(CB, 4); ln(122, 160, 208, 160); ln(122, 178, 188, 178); },
      function () { /* договор и счёт собираются сами */ pen(CW, 5); doc(64, 28, 128, 200, 5); pen(CB); tx("₽", 128, 184, 36); }
    ],
    about: [
      function () { pen(CW); tx("</>", 128, 130, 66); },
      function () { /* вы говорите напрямую с тем, кто делает */ pen(CW, 5); person(58, 124, 30); pen(CB, 5); person(198, 124, 30); pen(CB, 4); ln(98, 124, 158, 124); ln(146, 114, 158, 124, 146, 134); },
    ],
    faq: [
      function () { pen(CW); tx("?", 128, 134, 170); },
      function () { pen(CB, 16); check(128, 128, 58); }
    ],
    send: [
      function () { pen(CW, 5); plane(88, 172, 46); },
      function () { pen(CB, 5); plane(172, 92, 52); pen(CW, 3); ln(44, 216, 70, 194); ln(84, 182, 108, 160); },
      function () { pen(CB, 5); plane(198, 62, 38); pen(CB, 11); check(108, 164, 34); }
    ]
  };

  var cache = {};
  function sample(name, f) {
    var key = name + ":" + f;
    if (cache[key]) return cache[key];
    c.clearRect(0, 0, 256, 256);
    SCENES[name][f]();
    var d = c.getImageData(0, 0, 256, 256).data, pts = [];
    for (var y = 0; y < 256; y++) for (var x = 0; x < 256; x++) {
      var o = (y * 256 + x) * 4;
      if (d[o + 3] > 110) pts.push(x, y, d[o] > 200 && d[o + 2] < 140 ? 2 : (d[o + 2] > 200 && d[o] < 160 ? 0 : 1));
    }
    return (cache[key] = new Uint8Array(pts));
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { cache = {}; });

  var aspect = 1, days = 39, fno = 0; // fno — номер кадра у текущего блока
  var BLUE = 0, WHITE = 1, AMBER = 2, DIM = 3;

  /* места частиц для фигуры. Видимая область при z = 0: x от −aspect до aspect, y от −1 до 1 */
  function build(name) {
    var a = aspect, m = small.matches;
    var S = slot ? Math.max(0.3, slot.getBoundingClientRect().height / innerHeight * 2) : 1;
    var pts = SCENES[name] ? sample(name, Math.min(fno, SCENES[name].length - 1)) : null, np = pts ? pts.length / 3 : 0;
    for (var i = 0; i < N; i++) {
      var r1 = R[i * 3], r2 = R[i * 3 + 1], r3 = R[i * 3 + 2], u = i / N;
      var x = 0, y = 0, z = 0, col = DIM, sz = 1, fx = 0, fy = 0, fz = 0, k, j, own = 0;
      if (name === "bars" && u < 0.8) {
        /* год: двенадцать столбцов. Жёлтым — рабочие дни, которые уходят руками */
        k = i % 12;
        var per = 247 / 12, fill = Math.max(0, Math.min(1, (days - per * k) / per));
        var bw = a * 0.86, base = m ? -0.95 : -0.98, H = m ? 0.5 : 0.7;
        x = -bw + k * (2 * bw / 11) + (r2 - 0.5) * (m ? 0.03 : 0.055);
        y = base + r1 * H; z = (r3 - 0.5) * 0.06 - 0.2;
        if (r1 < fill) { col = AMBER; sz = 1.1; fy = 0.1; } else { col = DIM; sz = 0.95; }
      } else if (np && u < 0.86) {
        /* пиктограмма: частица садится на случайную точку рисунка */
        j = Math.floor(r1 * np) * 3;
        x = ((pts[j] + (r2 - 0.5) * 1.1) / 256 - 0.5) * S;
        y = (0.5 - (pts[j + 1] + (r3 - 0.5) * 1.1) / 256) * S; own = 1;
        z = (r2 - 0.5) * 0.04;
        col = pts[j + 2]; sz = col === WHITE ? 1 : 1.15;
      } else {
        /* поле под картинкой: волнистая плоскость, медленно течёт на зрителя */
        x = (r1 - 0.5) * 3.0 * Math.max(a, 0.9); z = -2.6 + r2 * 3.4;
        y = -0.84 + 0.08 * Math.sin(x * 3) + 0.06 * Math.cos(z * 4);
        col = r3 < 0.14 ? BLUE : DIM; sz = 0.85; fz = 0.5;
      }
      to[i * 3] = x; to[i * 3 + 1] = y; to[i * 3 + 2] = z;
      flow[i * 3] = fx; flow[i * 3 + 1] = fy; flow[i * 3 + 2] = fz;
      meta[i * 4 + 1] = col; meta[i * 4 + 2] = own; meta[i * 4 + 3] = sz;
    }
  }

  var held = {}, manual = {}; // какой кадр у блока и взяла ли страница управление кадрами
  var cur = null, mix = 1, mixFrom = 0, mixDur = 1700, alpha = 0, alphaGoal = 1, t0 = performance.now();
  function morph(name, dur) {
    /* то, куда летели, становится тем, откуда летим */
    from.set(to);
    for (var i = 0; i < N; i++) {
      colFrom[i] = meta[i * 4 + 1];
      if (meta[i * 4 + 2]) { from[i * 3] += off[0]; from[i * 3 + 1] += off[1]; }
    }
    build(name);
    push(bFrom, from); push(bCol, colFrom); push(bTo, to); push(bFlow, flow); push(bMeta, meta);
    cur = name; mixFrom = performance.now(); mixDur = dur || 1700; mix = reduce ? 1 : 0;
    wake();
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, small.matches ? 2 : 1.5);
    var w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    var na = innerWidth / innerHeight;
    gl.uniform1f(U.uPx, (small.matches ? 3.6 : 5.2) * dpr);
    if (Math.abs(na - aspect) > 0.02) { aspect = na; gl.uniform1f(U.uAspect, aspect); return true; }
    return false;
  }

  var ptr = [0, 0], ptrGoal = [0, 0], raf = 0, visible = true;
  var slot = null, off = [0, 0]; // место картинки на странице и его центр в координатах сцены
  function frame(now) {
    raf = 0;
    if (!visible) return;
    if (mix < 1) { var p = Math.min(1, (now - mixFrom) / mixDur); mix = p * p * (3 - 2 * p); }
    alpha += (alphaGoal - alpha) * 0.06;
    ptr[0] += (ptrGoal[0] - ptr[0]) * 0.05; ptr[1] += (ptrGoal[1] - ptr[1]) * 0.05;
    var time = (now - t0) / 1000;
    gl.uniform1f(U.uMix, mix); gl.uniform1f(U.uTime, reduce ? 3 : time); gl.uniform1f(U.uAlpha, alpha);
    gl.uniform1f(U.uSpin, reduce ? 0 : Math.sin(time * 0.13) * 0.14 + Math.sin(scrollY * 0.0011) * 0.1);
    if (slot) {
      var sr = slot.getBoundingClientRect();
      off[0] = ((sr.left + sr.width / 2) / innerWidth * 2 - 1) * aspect; off[1] = 1 - (sr.top + sr.height / 2) / innerHeight * 2;
    }
    gl.uniform2f(U.uOff, off[0], off[1]);
    gl.uniform2f(U.uPtr, ptr[0], ptr[1]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, N);
    if (!reduce || mix < 1 || Math.abs(alphaGoal - alpha) > 0.01) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  /* какой блок сейчас на середине экрана — та фигура и показывается */
  var blocks = IV.$$("[data-fx]");
  /* место под картинку в каждом блоке: на десктопе — справа от заголовка, на телефоне — под ним.
     Картинка из частиц едет вместе с этим местом, как обычная иллюстрация */
  blocks.forEach(function (b) {
    var rail = document.createElement("div"), sl = document.createElement("div");
    rail.className = "fx-rail"; sl.className = "fx-slot"; rail.setAttribute("aria-hidden", "true");
    rail.appendChild(sl);
    var h = IV.$("h1, h2", b) || IV.$("h3", b), at = h && (h.closest(".about-h") || h);
    if (b.classList.contains("hero")) IV.$(".hero-in", b).appendChild(rail);
    else if (at) {
      if (at.nextElementSibling && at.nextElementSibling.classList.contains("sub")) at = at.nextElementSibling;
      at.parentNode.insertBefore(rail, at.nextSibling);
    }
    b._slot = sl;
  });
  function pick(vh) {
    var mid = vh * 0.5, best = null;
    for (var i = 0; i < blocks.length; i++) {
      var r = blocks[i].getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) { best = blocks[i]; break; }
    }
    if (!best) return;
    var name = best.getAttribute("data-fx");
    alphaGoal = +(best.getAttribute("data-fx-dim") || 1);
    if (name !== cur) { fno = held[name] || 0; slot = best._slot || null; morph(name); }
    wake();
  }

  resize();
  gl.uniform1f(U.uAspect, aspect = innerWidth / innerHeight);
  /* первая фигура: частицы слетаются из россыпи */
  for (i = 0; i < N; i++) {
    to[i * 3] = (R[i * 3] - 0.5) * 5 * aspect; to[i * 3 + 1] = (R[i * 3 + 1] - 0.5) * 4; to[i * 3 + 2] = -2.5 + R[i * 3 + 2] * 3;
    meta[i * 4 + 1] = DIM; meta[i * 4 + 3] = 1;
  }
  IV.onScroll(pick);
  pick(innerHeight);
  if (!cur) { slot = blocks[0] ? blocks[0]._slot : null; morph("hero", 2400); }

  addEventListener("resize", function () { if (resize() && cur) morph(cur, 900); wake(); });
  document.addEventListener("visibilitychange", function () { visible = !document.hidden; wake(); });
  if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    addEventListener("pointermove", function (e) {
      ptrGoal[0] = e.clientX / innerWidth - 0.5; ptrGoal[1] = 0.5 - e.clientY / innerHeight;
    }, { passive: true });
  }

  /* кадры блока: идут по кругу сами, пока страница не взяла управление (пункт боли, вопрос в чате, шаг) */
  IV.fxFrame = function (name, f) {
    manual[name] = true;
    held[name] = f;
    if (name !== cur || f === fno) return;
    fno = f;
    morph(name, 1300);
  };
  if (!reduce) setInterval(function () {
    var sc = SCENES[cur];
    if (!sc || sc.length < 2 || manual[cur] || !visible || mix < 1) return;
    fno = (fno + 1) % sc.length;
    held[cur] = fno;
    morph(cur, 1500);
  }, 3800);

  /* ползунок часов в блоке цены перестраивает столбцы года */
  IV.fxDays = function (d) {
    days = d;
    if (cur === "bars") morph("bars", 700);
  };
})();
