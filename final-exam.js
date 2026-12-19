const finalLinks = `
  <a class="button outline" href="#final-test">Тест без повторов ${icon('arrow')}</a>
  <a class="button outline" href="#final-formulas">Формулы ${icon('formula')}</a>
  <a class="button outline" href="microeconomic-final-solutions.pdf?v=3">PDF для печати</a>`;
const finalParent = { title: 'Финальный тест', href: '#final-exam' };

function finalQuestion(item, prefix, index) {
  const options = item.choices ?? item.options;
  const number = index ?? item.number;
  const id = prefix + '-' + number;
  const answer = item.choices ? choiceText(item, item.correct) :
    item.fields.map(([label, value]) => label + ' · ' + practiceAnswerText(value)).join('<br>');
  const formulasMarkup = [
    ...(item.keys ?? []).map(key => formula(key)),
    ...(item.formulas ?? []).map(value => `<div class="formula">${value}</div>`)
  ];
  const body = `
    <p class="exam-rule">${answer}</p>
    ${finalWrittenMarkup(item)}
    <details class="final-more"><summary>Подробный разбор</summary>
    ${formulasMarkup.length ? `<h4>Исходные формулы</h4><div class="formula-group">${formulasMarkup.join('')}</div>` : ''}
    ${item.steps ? `<ol class="practice-steps">${item.steps.map(step => `<li>${step}</li>`).join('')}</ol>` : ''}
    ${item.explanation ? `<p>${item.explanation}</p>` : ''}
    </details>`;
  const topic = topicById[item.reference];
  return `<article class="exam-question solved-exam-question" id="${id}">
    <h3 class="exam-prompt final-stem">${item.title ? '' : `<span>${number}.</span> `}${item.prompt}</h3>
    ${item.table ? practiceTable(item.table) : ''}
    ${item.diagram ? finalExamDiagram() : ''}
    ${options ? `<ol class="exam-choices" role="list">${options.map((option, i) => `<li><span>${finalExamData.letters[i]})</span><span>${option}</span></li>`).join('')}</ol>` : ''}
    ${examSolution(id + '-solution', item.plot ? 'Ответ и график' : item.choices ? 'Ответ и пояснение' : 'Решение', body)}
    ${topic ? `<div class="concept-links"><span>Учебник</span><a id="${id}-theory" href="#topic/${topic.id}">${escapeHTML(topic.title)} · § ${topic.section}, с. ${topic.page}</a></div>` : ''}
  </article>`;
}

function finalStart(id, label) {
  return `<button type="button" class="button primary" data-final-start="${id}">${label} ${icon('arrow')}</button>`;
}

function finalExamPage(variant) {
  if (!variant) {
    return `${crumbs('Финальный тест', { title: 'Тренажёр', href: '#practice' })}
      <section class="collection practice exam">
        <h1>Финальный тест</h1>
        <p class="lead">В каждом варианте 16 тестовых вопросов, два расчётных задания, анализ графика и задача о фирме. За всю работу можно получить 30 баллов. В решениях есть краткие обоснования для контрольной и графики с пояснениями.</p>
        <div class="practice-modes">${finalExamData.variants.map(v => `
          <article class="practice-mode">
            <h2>Вариант ${v.number}</h2>
            <p>${v.number === 1 ? 'Издержки, рыночная цена и прибыль конкурентной фирмы.' : 'Оптимальный выпуск, монопольная цена и прибыль.'}</p>
            <div class="exam-shortcuts">${finalStart(v.number, 'Пройти вариант')}
              <a class="button outline" href="#final-exam/${v.number}">С решениями ${icon('arrow')}</a>
            </div>
          </article>`).join('')}</div>
        <nav class="exam-shortcuts" aria-label="Подготовка к финальному тесту">${finalLinks}</nav>
        <p class="note">В режиме проверки баллы и разбор появятся в конце. За задание с несколькими полями баллы начисляются, если верны все ответы. График и обоснования сверь с решением самостоятельно.</p>
      </section>`;
  }
  const n = variant.number;
  const base = '#final-exam/' + n;
  const sections = [
    ['tests', 'Тест · по 1 баллу', 'Тест 1–16', 0, 16],
    ['exercises', 'Расчёты · по 2 балла', 'Задания 17–18', 16, 18],
    ['graph', variant.questions[18].title, 'График', 18, 19],
    ['problems', variant.questions[19].title, 'Задача', 19, 20]
  ];
  return `${crumbs('Вариант ' + n, finalParent)}
    <section class="collection practice exam">
      <h1>Финальный тест · Вариант ${n}</h1>
      <nav class="exam-shortcuts" aria-label="Разделы варианта">
        ${finalStart(n, 'Пройти вариант')}
        ${sections.map(([id, , label]) => `<a class="button outline" href="${base}/${id}">${label}</a>`).join('')}
      </nav>
      <details class="exam-solution final-sheets" id="final-sheets-${n}">
        <summary><span>Оригинал варианта</span>${icon('chevron')}</summary>
        ${[1, 2, 3, 4].map(i => {
          const page = (n - 1) * 4 + i;
          return `<img loading="lazy" width="539" height="${i === 4 ? 666 : 761}" src="final-sheets/${page}.webp" alt="Вариант ${n}, страница ${page} оригинала">`;
        }).join('')}
      </details>
      ${sections.map(([id, heading, , start, end]) => `
        <section class="exam-section" aria-labelledby="exam-${id}">
          <h2 id="exam-${id}" tabindex="-1">${heading}</h2>
          ${variant.questions.slice(start, end).map(item => finalQuestion(item, 'final-v' + n)).join('')}
        </section>`).join('')}
      <nav class="exam-shortcuts exam-bottom" aria-label="Другие материалы">
        <a class="button outline" href="#final-exam">Оба варианта</a>
        <a class="button outline" href="#final-exam/${3 - n}">Вариант ${3 - n} ${icon('arrow')}</a>${finalLinks}
      </nav>
    </section>`;
}

function finalTestPage() {
  return `${crumbs('Тест без повторов', finalParent)}
    <section class="collection practice exam">
      <h1>Тест без повторов</h1>
      <p class="lead">${finalExamData.tests.length} вопрос из двух вариантов финального теста. Под каждым вопросом есть краткое обоснование для контрольной. В тренировке вопросы перемешиваются, а порядок ответов остаётся как на листе.</p>
      <nav class="exam-shortcuts" aria-label="Тренировка">
        ${finalStart('tests', 'Пройти тест')}
        <a class="button outline" href="#final-exam">К вариантам</a>
        <a class="button outline" href="#final-formulas">Формулы ${icon('formula')}</a>
      </nav>
      <section class="exam-section">${finalExamData.tests.map((item, i) => finalQuestion(item, 'final-all', i + 1)).join('')}</section>
    </section>`;
}

function finalFormulaPage() {
  const entries = [
    ['Общие и средние издержки', ['totalCost', 'afc', 'avc', 'atc'], [],
      'Q — выпуск. TC — суммарные издержки. FC и VC (также TFC и TVC) — постоянная и переменная части. AFC, AVC и ATC — те же издержки на единицу. AC и ATC здесь равнозначны.',
      'При FC = 10 000, VC = 5 000 и AC = 5 выпуск Q = (10 000 + 5 000) / 5 = 3 000.', 'average-cost'],
    ['Предельные издержки', ['marginalCost'], ['MC = TC′(Q)'],
      'MC показывает, сколько стоит дополнительная единица. Δ означает изменение. Для двух значений используй разность, для гладкой функции — производную.',
      'При TC = 100 + 0,5Q³ получаем MC = 1,5Q². При Q = 5 это 37,5.', 'average-cost'],
    ['Выручка, средний и предельный доход', ['revenue'], ['AR = TR / Q', 'MR = ΔTR / ΔQ', 'MR = TR′(Q)'],
      'P — цена, TR — выручка, AR — выручка на единицу, MR — прирост выручки при увеличении выпуска на единицу.',
      'При TR = 10Q − Q² + 2Q³ получаем MR = 10 − 2Q + 6Q². При Q = 5 это 150.', 'revenue'],
    ['Прибыль и безубыточность', ['accountingProfit', 'economicProfit'], ['π = TR − TC = (P − ATC) × Q'],
      'π — прибыль. При P = ATC и положительном выпуске выручка покрывает все издержки. В экономические издержки входят также упущенные доходы владельца.',
      'При P = 12, ATC = 12,7 и Q = 5 000 прибыль равна −3 500. Это убыток.', 'cost'],
    ['Конкурентная фирма и точка закрытия', [], ['P = MR = MC', 'P закрытия = min AVC', 'P безубыточности = min ATC'],
      'Ищи пересечение цены с растущей частью MC. При цене ниже минимума AVC производство останавливают. При равенстве оба решения дают один убыток. Между минимумами AVC и ATC фирма работает с убытком.',
      'При MC = Q + 10 и P = 30 выпуск Q = 20. Если AVC = 20, то работать выгоднее, чем остановиться.', 'perfect-competition'],
    ['Монополия с единой ценой', [], ['MR = MC', 'P = a − bQ', 'MR = a − 2bQ'],
      'a — цена при нулевом объёме спроса, b — величина снижения цены с каждой дополнительной единицей. Найди выпуск в точке, где MR пересекает MC сверху, а цену возьми из спроса.',
      'При P = 100 − Q и MC = 2Q решаем 100 − 2Q = 2Q. Получаем Q = 25 и P = 75.', 'monopoly'],
    ['Ресурсы и минимум издержек', ['producerOptimum'], ['VMP = P × MP', 'MRP = MR × MP'],
      'MP — предельный продукт ресурса. VMP — его стоимость, MRP — дополнительная выручка от ресурса. Для минимума затрат при внутреннем решении сравни MP труда и капитала на рубль. w и r — цены труда и капитала.',
      'Если MP = 4, P = 50 и MR = 40, то VMP = 200, а MRP = 160.', 'factor-optimum']
  ];
  return `${crumbs('Формулы', finalParent)}
    <section class="collection practice exam">
      <h1>Формулы к финальному тесту</h1>
      <nav class="exam-shortcuts" aria-label="Задания"><a class="button outline" href="#final-exam">К вариантам</a><a class="button outline" href="#final-test">Тест без повторов</a></nav>
      <section class="exam-section">${entries.map(([title, keys, extra, meaning, example, topic]) => `
        <article class="exam-question solved-exam-question">
          <h2>${title}</h2>
          <div class="formula-group">${keys.map(key => formula(key)).join('')}${extra.map(value => `<div class="formula">${value}</div>`).join('')}</div>
          <p>${meaning}</p>
          <p class="exam-write"><strong>Пример.</strong> ${example}</p>
          ${practiceReference(topic)}
        </article>`).join('')}</section>
    </section>`;
}
