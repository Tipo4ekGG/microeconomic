const practiceBank = Object.fromEntries([...practiceQuestions, ...practiceProblems, ...homeworkTasks, ...finalExamData.variants.flatMap(v => v.questions)].map(item => [item.id, item]));
const practiceStorageKey = 'microeconomic.practice.v1';

function loadPractice() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(practiceStorageKey));
    if (Array.isArray(saved?.items) && Number.isInteger(saved.index) &&
        saved.index >= 0 && saved.index < saved.items.length &&
        saved.items.every(item => item && Object.hasOwn(practiceBank, item.id))) {
      for (const entry of saved.items) {
        // Older attempts included a fourth field for profit in the last problem.
        if (saved.mode === 'final' && entry.id.endsWith('-20')) {
          for (const values of [entry.answer, entry.draft]) {
            if (values?.length === 4) values.splice(2, 1);
          }
        }
        if (entry.checked && entry.answer === null) delete entry.draft;
      }
      return saved;
    }
  } catch {
    // The current attempt still works if browser storage is unavailable.
  }
  return null;
}

let practiceAttempt = loadPractice();

function savePractice() {
  try {
    sessionStorage.setItem(practiceStorageKey, JSON.stringify(practiceAttempt));
  } catch {
    // Keep the current attempt in memory.
  }
}

function practiceShuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function practiceVariant() {
  const pick = items => items[Math.floor(Math.random() * items.length)];
  const tests = Object.keys(practiceChapters).slice(0, 8).map(chapter =>
    pick(practiceQuestions.filter(item => item.chapter === Number(chapter))));
  const market = pick(practiceProblems.filter(item => [4, 5].includes(item.chapter) && item.points === 2));
  const production = pick(practiceProblems.filter(item => [6, 8].includes(item.chapter) && item.points === 2));
  const costs = pick(practiceProblems.filter(item => item.chapter === 9 && item.points === 3));
  return [...practiceShuffle(tests), market, production, costs];
}

function practiceRehearsal() {
  const graphical = practiceShuffle(rehearsalGraphQuestions).slice(0, 2);
  const textual = practiceShuffle(practiceQuestions.filter(item => !item.promptChart));
  const byChapter = Object.keys(practiceChapters).map(chapter => textual.find(item => item.chapter === Number(chapter)));
  const additional = textual.filter(item => !byChapter.includes(item)).slice(0, 2);
  const problems = [];
  for (const chapters of [[2, 4], [4, 5], [6], [8], [9]]) {
    const candidates = practiceProblems.filter(item => chapters.includes(item.chapter) && !problems.includes(item));
    problems.push(candidates[Math.floor(Math.random() * candidates.length)]);
  }
  return [...practiceShuffle([...graphical, ...byChapter, ...additional]), ...problems];
}

function practiceReviewAtEnd(mode) {
  return mode === 'mock' || mode === 'rehearsal' || mode === 'final';
}

function startPractice(mode, chapter) {
  let items;
  if (mode === 'final') items = chapter === 'tests' ? practiceShuffle(finalExamData.tests) :
    finalExamData.variants.find(v => String(v.number) === chapter).questions;
  else if (mode === 'mock') items = practiceVariant();
  else if (mode === 'rehearsal') items = practiceRehearsal();
  else if (mode === 'homework') items = homeworkTasks.filter(item => chapter === 'all' || item.set === chapter);
  else if (mode === 'problems' && chapter === 'similar') items = practiceShuffle(practiceSimilarProblems);
  else {
    const pool = mode === 'tests' ? practiceQuestions : mode === 'problems' ? [...practiceProblems, ...homeworkTasks] :
      [...practiceQuestions, ...practiceProblems];
    items = practiceShuffle(pool.filter(item => chapter === 'all' || item.chapter === chapter));
  }
  practiceAttempt = {
    mode, chapter, index: 0, finished: false,
    items: items.map(item => ({
      id: item.id,
      order: item.choices ? (mode === 'final' ? item.choices.map((_, i) => i) : practiceShuffle(item.choices.map((_, i) => i))) : null,
      answer: null
    }))
  };
  savePractice();
}

function parsePracticeNumber(value) {
  const cleaned = value.trim().replaceAll('−', '-').replaceAll(',', '.')
    .replace(/^(?<sign>[+-]?)(?<whole>\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?<decimal>\.\d+)?$/, (_, sign, whole, decimal = '') =>
      sign + whole.replaceAll(/\s/g, '') + decimal);
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)) return Number(cleaned);
  const fraction = cleaned.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  if (fraction && Number(fraction[2])) return Number(fraction[1]) / Number(fraction[2]);
  return NaN;
}

function practiceCorrect(item, entry) {
  if (entry.answer === null) return false;
  return item.choices ? entry.answer === (item.correct ?? 0) :
    item.fields.every((field, index) => practiceFieldCorrect(item, entry, field, index));
}

function readPracticeForm(item, data) {
  if (item.choices) {
    const draft = data.get('choice');
    return { draft, answer: draft === null ? null : Number(draft), invalid: draft === null ? 0 : -1 };
  }
  const draft = item.fields.map((_, index) => data.get('value-' + index));
  const values = item.fields.map(([, , choices], index) => choices ? draft[index] : parsePracticeNumber(draft[index]));
  const invalid = values.findIndex((value, index) => {
    const choices = item.fields[index][2];
    return choices ? !choices.includes(value) : !Number.isFinite(value);
  });
  return { draft, answer: invalid === -1 ? values : null, invalid };
}

function practiceProgress(attempt) {
  return attempt.items.filter(entry => entry.answer !== null).length;
}

function practiceQuestionLabel(entry, index) {
  const state = entry.answer !== null ? 'есть ответ' : entry.checked ? 'пропущено' : 'без ответа';
  return `${index + 1} · ${state}`;
}

function practiceFieldCorrect(item, entry, [, expected], index) {
  const actual = entry.answer[index];
  if (typeof expected === 'string') return actual === expected;
  const tolerance = (item.set || item.roundToHundredths) && !Number.isInteger(expected) ? 0.005000001 : 1e-8;
  return Math.abs(actual - expected) <= tolerance;
}

function practiceAnswerText(value) {
  return typeof value === 'number' ? number.format(value) : escapeHTML(value);
}

function practiceSetLabel(set) {
  return 'ДЗ ' + (set === '2а' ? '2а_1' : set);
}

function practiceTable(table) {
  return `<div class="practice-table" tabindex="0" role="region" aria-label="${table.caption}"><table>
    <caption class="${table.hideCaption ? 'sr' : ''}">${table.caption}</caption><thead><tr>${table.headers.map(value => `<th scope="col">${value}</th>`).join('')}</tr></thead>
    <tbody>${table.rows.map(row => `<tr><th scope="row">${practiceAnswerText(row[0])}</th>${row.slice(1).map(value => `<td>${practiceAnswerText(value)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

function practiceChart(chart) {
  const styles = ['curve', 'green-line', 'blue-line', 'violet-line'];
  const minY = chart.minY ?? 0;
  const sx = x => 42 + 237 * x / chart.max[0];
  const sy = y => 161 - 136 * (y - minY) / (chart.max[1] - minY);
  const plotPoints = points => points.map(([x, y]) => `${sx(x).toFixed(2)},${sy(y).toFixed(2)}`).join(' ');
  const markedPoints = chart.lines.filter(line => line.mark).flatMap(line => line.points)
    .map(([x, y]) => `<circle class="chart-dot" cx="${sx(x)}" cy="${sy(y)}" r="3"><title>${number.format(x)} · ${number.format(y)}</title></circle>`).join('');
  const ticks = (axis, max) => chart.schematic ? [] : [...new Set([
    max, ...chart.lines.filter(line => line.mark).flatMap(line => line.points.map(point => point[axis]))
  ])].filter(value => value > 0).sort((a, b) => a - b);
  const areas = chart.areas ?? [];
  return `<figure class="homework-chart"><figcaption>${chart.title}</figcaption>
    <svg viewBox="0 0 300 200" role="img" aria-label="${chart.title}. По горизонтали ${chart.x}, по вертикали ${chart.y}.">
      ${ticks(0, chart.max[0]).map(value => `<path class="grid-line" d="M${sx(value)} 25V161"/><text x="${sx(value)}" y="176" text-anchor="middle">${number.format(value)}</text>`).join('')}
      ${ticks(1, chart.max[1]).map(value => `<path class="grid-line" d="M42 ${sy(value)}H279"/><text x="37" y="${sy(value) + 3}" text-anchor="end">${number.format(value)}</text>`).join('')}
      <path class="axis" d="M42 25V161H279"/>
      <text x="42" y="176" text-anchor="middle">0</text>${minY ? `<text x="37" y="164" text-anchor="end">${number.format(minY)}</text>` : ''}<text x="42" y="15">${chart.y}</text><text x="279" y="193" text-anchor="end">${chart.x}</text>
      ${areas.map((area, i) => `<polygon class="${i ? 'area-mint' : 'area-peach'}" points="${plotPoints(area.points)}"/>`).join('')}
      ${chart.lines.map((line, i) => line.pointsOnly ? '' : `<polyline class="${styles[i]}" points="${plotPoints(line.points)}"/>`).join('')}
      ${markedPoints}
    </svg>
    <ul class="chart-legend">${chart.lines.map((line, i) => `<li><span class="legend-${line.pointsOnly ? 'point' : styles[i]}"></span>${line.name}</li>`).join('')}${areas.map((area, i) => `<li><span class="legend-area-${i ? 'mint' : 'peach'}"></span>${area.name}</li>`).join('')}</ul>
  </figure>`;
}

function practiceReference(reference, linkId) {
  if (typeof reference !== 'string') return `<p class="note">Учебник · § ${reference.section}, с. ${reference.page}</p>`;
  const topic = topicById[reference];
  return `<a class="button outline"${linkId ? ` id="${linkId}"` : ''} href="#topic/${topic.id}">К теории · § ${topic.section}, с. ${topic.page}</a>`;
}

function choiceText(item, index) {
  return (item.correct == null ? '' : finalExamData.letters[index] + ') ') + item.choices[index];
}

function practiceExplanation(item, entry) {
  const formulasMarkup = [...(item.keys ?? []).map(key => formula(key)),
    ...(item.formulas ?? []).map(value => `<div class="formula">${value}</div>`)];
  const answers = item.choices ? `<p><strong>Правильный ответ</strong> · ${choiceText(item, item.correct ?? 0)}</p>
    ${entry.answer !== null && !practiceCorrect(item, entry) ? `<p><strong>Твой ответ</strong> · ${choiceText(item, entry.answer)}</p>` : ''}` :
    `<dl class="practice-answer-list">${item.fields.map(([label, expected], index) => {
      const wrong = entry.answer && !practiceFieldCorrect(item, entry, item.fields[index], index);
      return `<div><dt>${label}</dt><dd>${practiceAnswerText(expected)}${wrong ? `<small>Твой ответ · ${practiceAnswerText(entry.answer[index])}</small>` : ''}</dd></div>`;
    }).join('')}</dl>`;
  return `
    ${item.written ? answers + finalWrittenMarkup(item) + '<details class="final-more"><summary>Подробный разбор</summary>' : ''}
    ${formulasMarkup.length ? `<div class="practice-formulas"><h3>Исходные формулы</h3><div class="formula-group">${formulasMarkup.join('')}</div></div>` : ''}
    ${item.written ? '' : answers}
    ${item.steps ? `<ol class="practice-steps">${item.steps.map(step => `<li>${step}</li>`).join('')}</ol>` : `<p>${item.explanation}</p>`}
    ${item.written ? '</details>' : ''}
    ${item.solutionChart ? practiceChart(item.solutionChart) : ''}
    ${item.reference ? practiceReference(item.reference) : ''}`;
}

function practiceStartMarkup() {
  const chapterOptions = pool => Object.entries(practiceChapters).filter(([id]) =>
    pool.some(item => item.chapter === Number(id))).map(([id, title]) => `<option value="${id}">${title}</option>`).join('');
  return `
    <p class="lead">Дополнительная практика к первой контрольной по темам до издержек производства включительно.</p>
    <div class="practice-modes">
      <article class="practice-mode">
        <h2>Тесты</h2>
        <p>${practiceQuestions.length} вопроса с вариантами ответа и объяснением после проверки.</p>
        <form data-practice-topic="tests">
          <label for="practice-test-chapter">Тема тестов</label>
          <select name="chapter" id="practice-test-chapter"><option value="all">Все темы</option>${chapterOptions(practiceQuestions)}</select>
          <button class="button primary" type="submit">Решать тесты</button>
        </form>
      </article>
      <article class="practice-mode">
        <h2>Задачи</h2>
        <p>Оригинальные ДЗ, похожие задачи с другими числами и подборки по темам.</p>
        <form data-practice-topic="problems">
          <label for="practice-problem-chapter">Подборка задач</label>
          <select name="chapter" id="practice-problem-chapter">
            <optgroup label="Домашние задания">
              <option value="hw/all">Все задачи из ДЗ · ${homeworkTasks.length}</option>
              ${Object.entries(homeworkSets).sort(([a], [b]) => a.localeCompare(b, 'ru', { numeric: true }))
                .map(([id, title]) => `<option value="hw/${id}">${practiceSetLabel(id)} · ${title}</option>`).join('')}
            </optgroup>
            <optgroup label="Тренировка по теме">
              <option value="similar">Похожие на ДЗ · ${practiceSimilarProblems.length}</option>
              <option value="all">Все задачи тренажёра</option>${chapterOptions([...practiceProblems, ...homeworkTasks])}
            </optgroup>
          </select>
          <button class="button primary" type="submit">Решать задачи</button>
        </form>
      </article>
      <article class="practice-mode">
        <h2>Репетиция контрольной</h2>
        <p>13 тестовых заданий, в том числе с графиками, и 5 задач с развёрнутым решением. Ход решения можно записывать на бумаге, ответы проверяются в конце.</p>
        <button class="button primary" type="button" data-practice-start="rehearsal">Начать репетицию</button>
      </article>
      <article class="practice-mode">
        <h2>Пробный вариант</h2>
        <p>8 вопросов теста и 3 задачи на 15 баллов. Разбор и баллы появятся в конце.</p>
        <button class="button outline" type="button" data-practice-start="mock">Начать вариант</button>
      </article>
    </div>
    <p class="note">Номера страниц в разборах даны по изданию 2011 года. Формат репетиции взят из рассказов студентов, задания составлены по образцам прошлых лет.</p>`;
}

function practiceExerciseMarkup(attempt) {
  const entry = attempt.items[attempt.index];
  const item = practiceBank[entry.id];
  const reviewAtEnd = practiceReviewAtEnd(attempt.mode);
  const showFeedback = !reviewAtEnd && entry.checked && entry.answer !== null;
  const isLast = attempt.index === attempt.items.length - 1;
  const draft = entry.draft ?? entry.answer;
  const heading = attempt.mode === 'final' ? (attempt.chapter === 'tests' ? 'Финальный тест без повторов' : 'Финальный тест · Вариант ' + attempt.chapter) :
    attempt.mode === 'rehearsal' ? 'Репетиция контрольной' :
    attempt.mode === 'mock' ? 'Пробный вариант' : attempt.mode === 'tests' ? 'Тесты' : 'Задачи';
  return `
    <div class="practice-progress"><span>${heading}</span><span>Задание ${attempt.index + 1} из ${attempt.items.length}</span></div>
    <progress value="${practiceProgress(attempt)}" max="${attempt.items.length}" aria-label="Заданий с ответом"></progress>
    <nav class="practice-navigation" aria-label="Переход между заданиями">
      <button class="button outline" type="button" data-practice-go="${attempt.index - 1}" ${attempt.index === 0 ? 'disabled' : ''}>Назад</button>
      <select aria-label="Перейти к заданию" data-practice-jump>${attempt.items.map((question, index) =>
        `<option value="${index}"${attempt.index === index ? ' selected' : ''}>${practiceQuestionLabel(question, index)}</option>`).join('')}</select>
      <button class="button outline" type="button" data-practice-go="${attempt.index + 1}" ${isLast ? 'disabled' : ''}>Вперёд</button>
    </nav>
    <div class="practice-exercise">
      <div class="eyebrow ink">${item.set ? `${practiceSetLabel(item.set)} · № ${item.no}` :
        `${item.choices ? 'ТЕСТ' : 'ЗАДАЧА'}${['mock', 'final'].includes(attempt.mode) ? ` · ${item.points} ${item.points === 1 ? 'БАЛЛ' : item.points === 5 ? 'БАЛЛОВ' : 'БАЛЛА'}` : ''}`}</div>
      <h2 tabindex="-1" data-practice-heading id="practice-question">${attempt.mode === 'final' && !item.title ? (attempt.index + 1) + '. ' : ''}${item.title ?? item.prompt}</h2>
      ${item.title ? `<p class="${attempt.mode === 'final' ? 'final-stem' : ''}">${item.prompt}</p>` : ''}
      ${item.table ? practiceTable(item.table) : ''}
      ${item.diagram ? finalExamDiagram() : item.promptChart ? practiceChart(item.promptChart) : ''}
      ${showFeedback ? `
        <div class="practice-explanation" data-correct="${practiceCorrect(item, entry)}">
          <h3>${practiceCorrect(item, entry) ? 'Верно' : 'Проверь ответы'}</h3>
          ${practiceExplanation(item, entry)}
        </div>
        ${isLast ? '' : `<button class="button primary" type="button" data-practice-go="${attempt.index + 1}">Следующее задание</button>`}
      ` : `
        <form data-practice-answer aria-labelledby="practice-question">
          ${item.choices ? `<fieldset class="practice-options"><legend class="sr">Выбери один ответ</legend>${entry.order.map(index =>
            `<label><input name="choice" value="${index}" type="radio"${draft !== null && Number(draft) === index ? ' checked' : ''}><span>${choiceText(item, index)}</span></label>`).join('')}</fieldset>` :
            `${item.solutionChart || item.drawGraph ? '<p class="note">Построй график на бумаге и сравни его с графиком в разборе.</p>' : ''}
              <div class="practice-fields">${item.fields.map(([label, , choices], index) => `<label>${label}${choices ?
                `<select name="value-${index}" aria-label="${label}"><option value="">Выбрать</option>${choices.map((choice, i) => `<option value="${escapeHTML(choice)}"${draft?.[index] === choice ? ' selected' : ''}>${attempt.mode === 'final' && item.options && index === 0 ? finalExamData.letters[i] + ') ' + item.options[i] : choice}</option>`).join('')}</select>` :
                `<input type="text" name="value-${index}" value="${escapeHTML(draft?.[index] ?? '')}" maxlength="32" autocomplete="off" spellcheck="false" aria-describedby="practice-number-help">`}</label>`).join('')}</div>
              <p class="note" id="practice-number-help"${item.fields.every(field => field[2]) ? ' hidden' : ''}>Запятая, точка и дробь через «/» подходят.${item.set || item.roundToHundredths ? ' При необходимости округли до сотых.' : ''}</p>`}
          <p class="practice-error" role="alert"></p>
          <div class="practice-actions">
            ${reviewAtEnd && isLast ? '' : `<button class="button primary" type="submit">${reviewAtEnd ? 'Сохранить и дальше' : 'Проверить ответ'}</button>`}
            <button class="button outline" type="button" data-practice-skip>Пропустить</button>
          </div>
        </form>`}
    </div>
    ${isLast ? `<div class="practice-actions">
      <button class="button primary" type="button" data-practice-finish>${reviewAtEnd ? 'Завершить вариант' : 'Итог тренировки'}</button>
      <span class="practice-unanswered" data-practice-unanswered>Без ответа · ${attempt.items.length - practiceProgress(attempt)}</span>
    </div>` : ''}
    <button class="button practice-secondary" type="button" data-practice-menu>К режимам</button>`;
}

function practiceResultsMarkup(attempt) {
  const total = attempt.items.reduce((sum, entry) => sum + practiceBank[entry.id].points, 0);
  const showPoints = attempt.mode === 'final' || attempt.mode === 'mock' || attempt.mode === 'topic';
  const rehearsalTests = attempt.mode === 'rehearsal' ? attempt.items.filter(entry => practiceBank[entry.id].choices) : [];
  const correctTests = rehearsalTests.filter(entry => practiceCorrect(practiceBank[entry.id], entry)).length;
  const score = attempt.items.reduce((sum, entry) => {
    const item = practiceBank[entry.id];
    return sum + (practiceCorrect(item, entry) ? (showPoints ? item.points : 1) : 0);
  }, 0);
  return `
    <h2 tabindex="-1" data-practice-heading>${showPoints ? 'Результат' : 'Решено верно'} · ${score} из ${showPoints ? total : attempt.items.length}</h2>
    ${rehearsalTests.length ? `<p>Тесты · ${correctTests} из ${rehearsalTests.length}. Задачи · ${score - correctTests} из ${attempt.items.length - rehearsalTests.length}.</p>` : ''}
    <p class="lead">Открой задание, чтобы посмотреть решение.</p>
    <div class="practice-review">${attempt.items.map((entry, index) => {
      const item = practiceBank[entry.id];
      const correct = practiceCorrect(item, entry);
      const status = entry.answer === null ? (entry.checked ? 'Пропущено' : 'Без ответа') : correct ? 'Верно' : 'Есть ошибка';
      return `<details><summary><span>${item.set ? `${practiceSetLabel(item.set)} · № ${item.no}. ${item.title}` : `${attempt.mode === 'final' && item.title ? item.title : (index + 1) + '. ' + item.prompt}`}</span><small>${status}${showPoints ? ` · ${correct ? item.points : 0}/${item.points}` : ''}</small></summary>
        <div class="practice-review-body">${item.title ? `<p class="${attempt.mode === 'final' ? 'final-stem' : ''}">${item.prompt}</p>` : ''}${item.table ? practiceTable(item.table) : ''}${item.diagram ? finalExamDiagram() : item.promptChart ? practiceChart(item.promptChart) : ''}${practiceExplanation(item, entry)}</div>
      </details>`;
    }).join('')}</div>
    <div class="practice-actions">
      <button class="button primary" type="button" data-practice-retry>${attempt.mode === 'final' ? 'Пройти ещё раз' : practiceReviewAtEnd(attempt.mode) ? 'Новый вариант' : 'Повторить подборку'}</button>
      <button class="button outline" type="button" data-practice-menu>К режимам</button>
    </div>`;
}

let practiceShowMenu = false;

function practicePage() {
  return `${crumbs('Тренажёр')}<section class="collection practice"><h1>Тренажёр</h1>
    <div data-practice-archive>
    <h2>Финальный тест</h2>
    <nav class="practice-archive" aria-label="Финальный тест">
      <a class="button primary" href="#final-exam">Варианты 1–2 с решениями ${icon('arrow')}</a>
      <a class="button outline" href="#final-test">Тест без повторов ${icon('arrow')}</a>
      <a class="button outline" href="#final-formulas">Формулы к финальному тесту ${icon('formula')}</a>
      <a class="button outline" href="microeconomic-final-solutions.pdf?v=3">PDF для печати</a>
    </nav>
    <h2>Первая контрольная</h2>
    <nav class="practice-archive" aria-label="Первая контрольная">
      <a class="button primary" href="#exam-variants">Варианты 1–4 с решениями ${icon('arrow')}</a>
      <a class="button outline" href="#exam-test">Тест без повторов ${icon('arrow')}</a>
      <a class="button outline" href="#exam-formulas">Формулы к вариантам 1–4 ${icon('formula')}</a>
      <a class="button outline" href="microeconomic-variants-1-4-solutions.pdf">PDF для печати</a>
      <a class="button outline" href="#exam-2023">Разбор контрольных 2023 года ${icon('arrow')}</a>
    </nav></div>
    <div data-practice-body></div></section>`;
}

function setupPractice(moveFocus = false) {
  const body = main.querySelector('[data-practice-body]');
  const attempt = practiceAttempt;
  main.querySelector('[data-practice-archive]').hidden = !!attempt && !practiceShowMenu;
  body.innerHTML = !attempt || practiceShowMenu ? practiceStartMarkup() :
    attempt.finished ? practiceResultsMarkup(attempt) : practiceExerciseMarkup(attempt);
  if (attempt?.mode === 'final' && !practiceShowMenu) {
    body.insertAdjacentHTML('beforeend', '<a class="button outline" href="#final-exam">К финальному тесту</a>');
  }
  if (attempt && practiceShowMenu) {
    body.insertAdjacentHTML('afterbegin', '<p><button type="button" class="button outline" data-practice-resume>Вернуться к текущей попытке</button></p>');
  }

  function start(mode, chapter) {
    startPractice(mode, chapter);
    practiceShowMenu = false;
    setupPractice(true);
  }

  function go(index) {
    if (index < 0 || index >= attempt.items.length) return;
    attempt.index = index;
    savePractice();
    setupPractice(true);
  }

  for (const button of body.querySelectorAll('[data-practice-start]')) {
    button.addEventListener('click', () => start(button.dataset.practiceStart));
  }
  for (const form of body.querySelectorAll('[data-practice-topic]')) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const chapter = new FormData(form).get('chapter');
      if (chapter.startsWith('hw/')) start('homework', chapter.slice(3));
      else start(form.dataset.practiceTopic, chapter === 'all' || chapter === 'similar' ? chapter : Number(chapter));
    });
  }
  for (const button of body.querySelectorAll('[data-practice-go]')) {
    button.addEventListener('click', () => go(Number(button.dataset.practiceGo)));
  }
  body.querySelector('[data-practice-jump]')?.addEventListener('change', event => go(Number(event.target.value)));
  body.querySelector('[data-practice-finish]')?.addEventListener('click', () => {
    attempt.finished = true;
    savePractice();
    setupPractice(true);
  });
  body.querySelector('[data-practice-skip]')?.addEventListener('click', () => {
    const entry = attempt.items[attempt.index];
    entry.answer = null;
    delete entry.draft;
    entry.checked = true;
    go(Math.min(attempt.index + 1, attempt.items.length - 1));
  });
  body.querySelector('[data-practice-retry]')?.addEventListener('click', () => start(attempt.mode, attempt.chapter));
  body.querySelector('[data-practice-menu]')?.addEventListener('click', () => {
    practiceShowMenu = true;
    setupPractice(true);
  });
  body.querySelector('[data-practice-resume]')?.addEventListener('click', () => {
    practiceShowMenu = false;
    setupPractice(true);
  });

  const form = body.querySelector('[data-practice-answer]');
  if (form) {
    const entry = attempt.items[attempt.index];
    const item = practiceBank[entry.id];
    const error = form.querySelector('.practice-error');
    const reviewAtEnd = practiceReviewAtEnd(attempt.mode);

    form.addEventListener('input', () => {
      const { draft, answer } = readPracticeForm(item, new FormData(form));
      entry.draft = draft;
      error.textContent = '';
      if (reviewAtEnd) {
        entry.answer = answer;
        entry.checked = answer !== null;
        const answered = practiceProgress(attempt);
        body.querySelector('progress').value = answered;
        body.querySelector('[data-practice-jump]').options[attempt.index].textContent =
          practiceQuestionLabel(entry, attempt.index);
        const unanswered = body.querySelector('[data-practice-unanswered]');
        if (unanswered) unanswered.textContent = `Без ответа · ${attempt.items.length - answered}`;
      }
      savePractice();
    });

    form.addEventListener('submit', event => {
      event.preventDefault();
      const { draft, answer, invalid } = readPracticeForm(item, new FormData(form));
      if (invalid !== -1) {
        if (item.choices) {
          error.textContent = 'Выбери ответ или пропусти задание.';
          form.querySelector('input').focus();
        } else {
          error.textContent = item.fields[invalid][2] ? 'Выбери вариант ответа в выделенном поле.' : 'Введи число в выделенном поле.';
          form.elements['value-' + invalid].focus();
        }
        return;
      }
      entry.draft = draft;
      entry.answer = answer;
      entry.checked = true;
      if (reviewAtEnd) go(Math.min(attempt.index + 1, attempt.items.length - 1));
      else {
        savePractice();
        setupPractice(true);
      }
    });
  }

  if (moveFocus) {
    const heading = body.querySelector('[data-practice-heading]') ?? main.querySelector('h1');
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  updateFormulaOverflow();
}
