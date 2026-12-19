// Каждая схема строится в координатах 360 × 224. Метки и линии общие для сайта и печати.
const finalPlots = (() => {
  const ink = '#203640', green = '#286649', blue = '#245d92', red = '#a53c27', gray = '#627681';
  const plots = {};
  let parts = [];
  const line = (points, color = ink, width = 2, dash = false) =>
    parts.push(`<polyline points="${points.map(p => p.map(n => +n.toFixed(2)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ' stroke-dasharray="5 4"' : ''}/>`);
  const path = (x1, y1, x2, y2, color, width, dash) => line([[x1, y1], [x2, y2]], color, width, dash);
  const curve = (a, b, fn, color) => line(Array.from({ length: 65 }, (_, i) => fn(a + (b - a) * i / 64)), color);
  const dot = (x, y, color = ink) => parts.push(`<circle cx="${x}" cy="${y}" r="3.6" fill="${color}"/>`);
  const label = (x, y, value, color = ink, anchor = 'middle') =>
    parts.push(`<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}">${value}</text>`);
  const markX = (x, y, value) => { path(x, y, x, 192, gray, 1.2, true); label(x, 211, value); };
  const markY = (x, y, value) => { path(46, y, x, y, gray, 1.2, true); label(39, y + 4, value, ink, 'end'); };
  const area = (x, top, bottom, fill = '#d7ebdf') =>
    parts.push(`<rect x="46" y="${top}" width="${x - 46}" height="${bottom - top}" fill="${fill}"/>`);
  function save(id, title, tip, y = 'P', x = 'Q') {
    line([[46, 12], [46, 192], [340, 192]], ink, 1.4);
    line([[42, 19], [46, 12], [50, 19]], ink, 1.4);
    line([[333, 188], [340, 192], [333, 196]], ink, 1.4);
    label(35, 18, y, ink, 'end'); label(341, 211, x);
    label(37, 207, '0');
    plots[id] = { title, tip, svg: `<svg viewBox="0 0 360 224" role="img" aria-label="${title}">${parts.join('')}</svg>` };
    parts = [];
  }

  markX(206, 88, 'Q*');
  path(46, 88, 328, 88, blue); label(110, 77, 'd = P = AR = MR', blue);
  path(46, 168, 310, 36, red); label(312, 26, 'MC', red); dot(206, 88);
  save('price', 'Спрос на продукцию конкурентной фирмы', 'Проводим горизонталь на уровне рыночной цены. Пересечение этой линии с растущей MC даёт оптимальный выпуск Q* работающей фирмы.');

  markX(187, 99, 'Q*');
  path(58, 35, 316, 163, blue); path(58, 163, 316, 35, red);
  label(309, 24, 'MC', red); label(314, 180, 'MR', blue); dot(187, 99);
  label(111, 104, 'MR > MC', green); label(269, 104, 'MR &lt; MC', red);
  save('rule', 'Условие максимума прибыли', 'Находим точку пересечения MR и MC. Слева выпуск выгодно увеличивать, справа — сокращать. Из точки пересечения опускаем вертикаль на ось Q.', '₽');

  path(190, 29, 190, 192, green); label(206, 31, 'S', green);
  label(190, 211, 'T₀'); 
  for (const [i, y] of [116, 68].entries()) {
    markY(190, y, i ? 'R₂' : 'R₁');
    path(99, y - 45.5, 302, y + 56, blue); label(318, y + 60, i ? 'D₂' : 'D₁', blue); dot(190, y);
  }
  save('land', 'Предложение земли', 'По горизонтали откладываем площадь земли T, по вертикали — ренту R. Проводим вертикальную S через T₀. При росте спроса с D₁ до D₂ рента растёт, а площадь остаётся прежней.', 'R', 'T');

  // K = 9800 / L, наклон касательной при L = 140 равен −0,5.
  markX(186, 122, 'L*'); markY(186, 122, 'K*');
  path(46, 52, 326, 192, red);
  curve(59, 275, u => [46 + u, 192 - 9800 / u], green);
  label(258, 131, 'Изокванта', green); label(95, 105, 'Изокоста', red);
  dot(186, 122); label(195, 110, 'E');
  save('inputs', 'Минимум издержек при заданном выпуске', 'Проводим изокосту, касающуюся заданной изокванты в точке E. Модули наклонов в точке касания равны, поэтому MP(L) / MP(K) = w / r.', 'K', 'L');

  for (const regulated of [false, true]) {
    // Схематический пример с постоянными предельными издержками.
    markX(154, 96, 'Qм'); markY(154, 96, 'Pм');
    path(46, 160, 331, 160, red); label(331, 151, 'MC', red);
    label(38, 164, 'Pк', ink, 'end');
    path(46, 32, 316, 192, blue); path(46, 32, 181, 192, green);
    label(316, 181, 'D', blue); label(133, 183, 'MR', green);
    if (regulated) {
      markX(208, 128, 'Q₁'); label(38, 132, 'P₁', ink, 'end');
      path(46, 128, 327, 128, '#795490', 1.8, true); label(283, 118, 'Потолок', '#795490'); dot(208, 128);
    }
    markX(262, 160, 'Qк'); dot(262, 160); dot(154, 160); dot(154, 96);
    // На D при Qм цена соответствует y = 96.
    save(regulated ? 'ceiling' : 'monopoly', regulated ? 'Снижение монопольной цены' : 'Монополия и конкуренция',
      regulated ? 'Между Pм и Pк проводим горизонталь P₁ до спроса D. Опускаем вертикаль на ось Q. При таком потолке Qм < Q₁ < Qк.' :
      'Пересечение MR и MC даёт Qм. От Qм поднимаемся до спроса D и считываем Pм. При конкуренции D пересекает MC в точке с бо́льшим выпуском Qк и более низкой ценой Pк.');
  }

  for (const kind of ['shutdown', 'zero', 'long']) {
    const stop = kind === 'shutdown', longRun = kind === 'long';
    const average = stop ? 'AVC' : longRun ? 'LRAC' : 'ATC';
    const marginal = longRun ? 'LMC' : 'MC';
    const level = stop ? 166 : 118;
    markX(186, 118, stop ? 'Q₀' : 'Q*');
    if (stop) markY(186, 118, 'min');
    // AC = c + a(Q − Q*)², MC = AC + Q × AC′.
    curve(0, 272, u => [46 + u, 118 - .0037 * (u - 140) ** 2], green);
    curve(0, 201, u => [46 + u, 118 - .0037 * (u - 140) * (3 * u - 140)], red);
    path(46, level, 332, level, blue); label(38, level + 4, 'P', blue, 'end');
    label(315, 95, average, green); label(261, 29, marginal, red);
    label(295, level + 17, 'P = MR', blue);
    dot(186, 118);
    save(kind, stop ? 'Остановка производства' : longRun ? 'Долгосрочное равновесие' : 'Цена безубыточности',
      stop ? 'Отмечаем минимум AVC в точке пересечения с MC. Если горизонталь цены лежит ниже этого минимума, оптимальный выпуск равен нулю.' :
      longRun ? 'В минимуме LRAC проводим горизонталь цены. В этой же точке LMC пересекает LRAC. Фирма покрывает все экономические издержки.' :
      'На рисунке показана наименьшая безубыточная цена. Горизонталь P касается ATC в её минимуме, где MC = ATC. При этом выпуске прибыль равна нулю.');
  }

  area(228, 66, 115);
  markX(228, 66, '14'); markY(228, 115, '22'); label(38, 70, '36', ink, 'end'); label(38, 168, '8', ink, 'end');
  path(46, 164, 306, 24, red); path(46, 164, 306, 94, green); path(46, 66, 328, 66, blue);
  label(318, 23, 'MC', red); label(325, 98, 'ATC', green); label(292, 55, 'P = MR', blue);
  label(130, 95, 'π = 196', green); dot(228, 66); dot(228, 115);
  save('profit', 'Прибыль конкурентной фирмы', 'Из точки 8 на оси цен проводим MC = 8 + 2q и ATC = 8 + q. Горизонталь P = 36 пересекает MC при q = 14. На этом выпуске ATC = 22. Прямоугольник между 36 и 22 до q = 14 показывает прибыль.', 'P', 'q');

  markX(206, 72, '20'); markY(206, 112, '20');
  label(38, 76, '30', ink, 'end'); label(38, 156, '10', ink, 'end');
  path(46, 72, 326, 72, blue); path(46, 152, 302, 24, red); path(46, 152, 302, 88, green);
  label(318, 24, 'MC', red); label(319, 100, 'AVC', green); label(284, 61, 'P = MR', blue); dot(206, 72); dot(206, 112);
  save('short', 'Краткосрочный выпуск при P = 30', 'Строим прямые MC = Q + 10 и AVC = 0,5Q + 10. Горизонталь P = 30 пересекает MC при Q = 20. В этой точке AVC = 20 ниже цены.');

  area(171, 72, 151.36);
  markX(171, 72, '25'); markY(171, 72, '75'); markY(171, 112, '50'); markY(171, 151.36, '25,4');
  label(38, 36, '100', ink, 'end'); label(296, 211, '50');
  path(46, 32, 326, 121.6, blue); path(46, 32, 296, 192, green); path(46, 192, 296, 32, red);
  label(335, 126, 'D', blue); label(302, 179, 'MR', green); label(311, 32, 'MC', red);
  for (const y of [72, 112, 151.36]) dot(171, y);
  label(92, 129, 'π = 1 240', green);
  save('numeric', 'Монопольная цена и прибыль', 'Строим D по P = 100 − q, MR = 100 − 2q и MC = 2q. Пересечение MR и MC даёт q = 25 и MR = 50. Поднимаемся до D и находим P = 75. Нижняя граница прибыли равна ATC(25) = 635 / 25 = 25,4.', 'P', 'q');

  // Обозначения выпусков оставлены в том же порядке, что на бланке.
  area(196, 92, 114, '#f8dcd0');
  markX(166, 145, 'q₃'); markX(196, 114, 'q₁'); markX(222, 90, 'q₄'); markX(249, 50, 'q₂');
  // Эскиз средних издержек с минимумами при q₃ и q₄.
  curve(84, 289, x => [x, 90 - (x - 222) ** 2 * (x < 222 ? .00345 : .011)], green);
  curve(46, 297, x => [x, 145 - (x - 166) ** 2 * (x < 166 ? .0066 : .0037)], blue);
  curve(46, 166, x => [x, 165 - (x - 126) ** 2 * (x < 126 ? .018 : .0125)], red);
  line([[166, 145], [196, 114], [222, 90], [237, 71], [249, 50], [258, 25]], red);
  for (const [y, name] of [[50, 'P₁'], [114, 'P₂']]) {
    path(46, y, 335, y, ink, 1.3, true);
    label(38, y + 4, name, ink, 'end');
  }
  label(122, 108, 'Убыток', red);
  label(114, 27, 'ATC', green); label(314, 78, 'AVC', blue); label(280, 27, 'MC', red);
  dot(196, 114); dot(196, 92, green);
  save('loss', 'Минимум убытков при цене P₂', 'От P₂ идём до растущей ветви MC и опускаем вертикаль на ось выпуска. Получаем q₁. Отмечаем ATC при q₁ и выделяем прямоугольник убытка высотой ATC(q₁) − P₂ и шириной q₁.', 'P', 'q');

  return plots;
})();
