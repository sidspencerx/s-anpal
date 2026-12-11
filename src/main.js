import './style.css'
import { analyzeAnagrams, analyzePalindromes, formatCount, joinList, wordQuality } from './generate.js'
import { extendedDictionary, loadExtendedDictionary } from './lexicon.js'

const PAGE_SIZE = 200
const COPY_FEEDBACK_MS = 1400

let mode = 'anagram'
let page = 1
let lastAnalysis = null

const input = document.querySelector('#input')
const clearButton = document.querySelector('#clear')
const chips = document.querySelector('#chips')
const modes = document.querySelector('#modes')
const modeButtons = modes.querySelectorAll('.mode')
const status = document.querySelector('#status')
const results = document.querySelector('#results')
const realOnly = document.querySelector('#real-only')
const filters = document.querySelector('.filters')

function debounce(fn, delay) {
  let timer
  const debounced = (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
  debounced.cancel = () => clearTimeout(timer)
  return debounced
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function modeWords(currentMode) {
  return currentMode === 'anagram'
    ? { one: 'distinct anagram', many: 'distinct anagrams', copy: 'English anagrams' }
    : { one: 'possible palindrome', many: 'possible palindromes', copy: 'English palindromes' }
}

function renderEmpty(currentMode) {
  const empty = element('div', 'empty')
  empty.append(
    element(
      'p',
      '',
      currentMode === 'anagram'
        ? 'Type a word or phrase above to find English words and phrases that use every letter.'
        : 'Type a word or phrase above to find English palindromes hiding in its letters.',
    ),
  )
  return empty
}

function renderLetters(counts) {
  const letters = element('p', 'letters')
  const entries = [...counts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  letters.append(
    element('span', 'letters-label', 'Letters used'),
    ' ',
    element('span', 'letters-list', entries.map(([ch, count]) => `${ch}×${count}`).join(' · ')),
  )
  return letters
}

function renderVerdict() {
  return element('p', 'verdict', '✓ Already a palindrome — it reads the same both ways.')
}

function renderImpossible(analysis) {
  const error = element('div', 'error')
  error.append(
    element('p', 'error-title', 'No palindrome is possible'),
    element(
      'p',
      '',
      `The letters ${joinList(analysis.oddLetters)} each appear an odd number of times. A palindrome can have at most one letter with an odd count.`,
    ),
  )
  return error
}

function renderSummary(analysis, total, currentMode, list) {
  const words = modeWords(currentMode)
  const summary = element('div', 'summary')
  const count = element('p', 'summary-count')
  const detail = element(
    'span',
    'summary-detail',
    `from ${analysis.length} ${analysis.length === 1 ? 'letter' : 'letters'}`,
  )

  count.append(
    element('strong', '', formatCount(total)),
    ` ${total === 1n ? words.one : words.many} `,
    detail,
  )

  const copyAll = element('button', 'copy-all', 'Copy all')
  copyAll.type = 'button'
  copyAll.title = `Copy all ${formatCount(total)} ${words.copy}`

  let timer
  copyAll.addEventListener('click', async () => {
    const ok = await copyText(list.join('\n'))
    copyAll.textContent = ok ? 'Copied!' : 'Copy failed'
    copyAll.classList.toggle('copied', ok)
    clearTimeout(timer)
    timer = setTimeout(() => {
      copyAll.textContent = 'Copy all'
      copyAll.classList.remove('copied')
    }, COPY_FEEDBACK_MS)
  })

  summary.append(count, copyAll)
  return summary
}

function renderAnagramNote() {
  return element(
    'p',
    'note',
    'Every result uses all of the letters exactly once. Two-word phrases use the full dictionary. Three- and four-word phrases use common words, for inputs of 8 to 16 letters.',
  )
}

function renderNoAnagrams(analysis, hiddenTotal) {
  const empty = element('div', 'empty')
  if (hiddenTotal > 0n) {
    empty.append(
      element('p', 'empty-title', 'No anagram from checked words'),
      element(
        'p',
        '',
        `${hiddenTotal === 1n ? 'The only result uses' : `All ${formatCount(hiddenTotal)} results use`} words outside the checked dictionary. Uncheck "Real words only" to see them.`,
      ),
    )
    return empty
  }
  empty.append(
    element('p', 'empty-title', 'No English anagram found'),
    element(
      'p',
      '',
      `No arrangement of these ${analysis.length} letters spells an English word or phrase from the bundled dictionary.`,
    ),
  )
  return empty
}

function renderNoPalindromes(analysis) {
  const empty = element('div', 'empty')
  empty.append(
    element('p', 'empty-title', 'No English palindrome found'),
    element(
      'p',
      '',
      analysis.palindrome
        ? 'These letters read the same both ways, but they do not spell a listed English word or phrase.'
        : `No arrangement of these ${analysis.length} letters is a listed English word or phrase.`,
    ),
  )
  return empty
}

function renderPalindromeNote() {
  return element('p', 'note', 'Only English words and phrases from the bundled dictionary are listed.')
}

// Keeps the current page inside the list and returns the items on it.
function pageSlice(items) {
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  if (page < 1) page = 1
  if (page > pageCount) page = pageCount
  const start = (page - 1) * PAGE_SIZE
  return { items: items.slice(start, start + PAGE_SIZE), start, pageCount }
}

function goToPage(nextPage, focusNext) {
  if (!lastAnalysis) return
  page = nextPage
  render(lastAnalysis, mode)
  results.scrollIntoView({ behavior: 'smooth', block: 'start' })

  // The pager is rebuilt on each page, so put focus back on a step button.
  const steps = results.querySelectorAll('.page-step')
  const target = [steps[focusNext ? 1 : 0], steps[focusNext ? 0 : 1]].find(
    (step) => step && !step.disabled,
  )
  if (target) target.focus({ preventScroll: true })
}

function renderPager(pageCount, total, start, shown) {
  const pager = element('nav', 'pager')
  pager.setAttribute('aria-label', 'Result pages')

  const previous = element('button', 'page-step', 'Previous')
  previous.type = 'button'
  previous.disabled = page <= 1
  previous.addEventListener('click', () => goToPage(page - 1, false))

  const next = element('button', 'page-step', 'Next')
  next.type = 'button'
  next.disabled = page >= pageCount
  next.addEventListener('click', () => goToPage(page + 1, true))

  pager.append(
    previous,
    element(
      'p',
      'pager-status',
      `Page ${page} of ${pageCount} · showing ${formatCount(start + 1)}–${formatCount(start + shown)} of ${formatCount(total)}`,
    ),
    next,
  )
  return pager
}

function renderResults(list) {
  const grid = element('div', 'results')

  for (const result of list) {
    const card = element('button', 'result-card')
    card.type = 'button'
    card.setAttribute('aria-label', `Copy ${result}`)

    const hint = element('span', 'copy-hint', 'Copy')
    const tail = element('span', 'result-tail')
    if (wordQuality(result) === 2) tail.append(element('span', 'tag', 'unverified'))
    tail.append(hint)
    card.append(element('code', '', result), tail)

    let timer
    card.addEventListener('click', async () => {
      const ok = await copyText(result)
      hint.textContent = ok ? 'Copied' : 'Copy failed'
      card.classList.toggle('copied', ok)
      clearTimeout(timer)
      timer = setTimeout(() => {
        hint.textContent = 'Copy'
        card.classList.remove('copied')
      }, COPY_FEEDBACK_MS)
    })

    grid.append(card)
  }

  return grid
}

function render(analysis, currentMode) {
  status.replaceChildren()
  results.replaceChildren()

  draw(analysis, currentMode)

  if (currentMode !== 'anagram') return
  if (extendedDictionary.loading) {
    status.append(element('p', 'loading', 'Loading the full anagram dictionary…'))
  } else if (extendedDictionary.failed) {
    status.append(
      element('p', 'loading', 'The full dictionary did not load, so results use the built-in list.'),
    )
  }
}

function draw(analysis, currentMode) {
  if (analysis.kind === 'empty') {
    status.append(renderEmpty(currentMode))
    return
  }

  status.append(renderLetters(analysis.counts))

  if (analysis.kind === 'possible' && analysis.palindrome) {
    status.append(renderVerdict())
  }

  if (analysis.kind === 'impossible') {
    status.append(renderImpossible(analysis))
    return
  }

  if (currentMode === 'anagram') {
    const checked = realOnly.checked
    const list = checked
      ? analysis.results.filter((result) => wordQuality(result) < 2)
      : analysis.results
    const hiddenTotal = analysis.total - analysis.verifiedTotal
    const visibleTotal = checked ? analysis.verifiedTotal : analysis.total

    if (list.length === 0) {
      status.append(renderNoAnagrams(analysis, checked ? hiddenTotal : 0n))
      return
    }

    const shown = pageSlice(list)

    status.append(renderSummary(analysis, visibleTotal, currentMode, list))
    status.append(renderAnagramNote())
    if (checked && hiddenTotal > 0n) {
      status.append(
        element(
          'p',
          'note',
          `${formatCount(hiddenTotal)} of these results ${hiddenTotal === 1n ? 'uses' : 'use'} words outside the checked dictionary. Uncheck "Real words only" to include them.`,
        ),
      )
    }
    results.append(renderResults(shown.items))

    if (shown.pageCount > 1) {
      results.append(renderPager(shown.pageCount, list.length, shown.start, shown.items.length))
    }
    return
  }

  if (analysis.results.length === 0) {
    status.append(renderNoPalindromes(analysis))
    return
  }

  const shown = pageSlice(analysis.results)

  status.append(renderSummary(analysis, analysis.total, currentMode, analysis.results))
  status.append(renderPalindromeNote())
  results.append(renderResults(shown.items))

  if (shown.pageCount > 1) {
    results.append(renderPager(shown.pageCount, analysis.total, shown.start, shown.items.length))
  }
}

function update() {
  const analysis = mode === 'anagram' ? analyzeAnagrams(input.value) : analyzePalindromes(input.value)
  page = 1
  lastAnalysis = analysis
  render(analysis, mode)
}

const debouncedUpdate = debounce(update, 150)

input.addEventListener('input', debouncedUpdate)
input.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return
  event.preventDefault()
  debouncedUpdate.cancel()
  update()
})

clearButton.addEventListener('click', () => {
  debouncedUpdate.cancel()
  input.value = ''
  update()
  input.focus()
})

chips.addEventListener('click', (event) => {
  const chip = event.target.closest('.chip')
  if (!chip) return
  debouncedUpdate.cancel()
  input.value = chip.dataset.value
  update()
  input.focus()
})

function syncFilters() {
  filters.hidden = mode !== 'anagram'
}

modes.addEventListener('click', (event) => {
  const button = event.target.closest('.mode')
  if (!button || button.dataset.mode === mode) return
  mode = button.dataset.mode
  for (const other of modeButtons) {
    other.setAttribute('aria-pressed', String(other.dataset.mode === mode))
  }
  syncFilters()
  debouncedUpdate.cancel()
  update()
})

realOnly.addEventListener('change', () => {
  debouncedUpdate.cancel()
  update()
})

const dictionaryLoad = loadExtendedDictionary(`${import.meta.env.BASE_URL}anagram-words.txt`)
syncFilters()
update()
dictionaryLoad.then(() => update())
