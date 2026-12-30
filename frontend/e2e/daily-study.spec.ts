import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { derivatives, files } from './content'

const doubleTapMs = 450
const oneDayMs = 24 * 60 * 60 * 1000

test.describe.configure({ mode: 'serial' })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      this.addEventListener('ended', () => document.documentElement.setAttribute('data-heard', String(this.duration)), { once: true })
      return play.call(this)
    }
  })
  await page.goto('/')
  await page.getByLabel('密碼').fill(process.env.OWNER_PASSWORD ?? '')
  await page.getByRole('button', { name: '登入' }).click()
})

async function tapOnceShown(target: Locator) {
  await target.waitFor()
  await target.page().waitForTimeout(doubleTapMs)
  await target.click()
}

async function press(page: Page, name: string | RegExp, role: 'button' | 'link' = 'button') {
  await tapOnceShown(page.getByRole(role, { name }))
}

async function openPlace(page: Page, name: '今天' | '全書' | '練習' | '紀錄') {
  await tapOnceShown(page.getByRole('navigation', { name: '主要' }).getByRole('link', { name }))
}

async function backToToday(page: Page) {
  await tapOnceShown(page.getByRole('link', { name: '回到今天' }))
  await expect(page).toHaveURL('/')
}

type Place = { left: number; top: number; bottom: number; width: number }

async function placesOfOptions(page: Page): Promise<Place[]> {
  return page.locator('[data-reason] li').evaluateAll(async (options) => {
    await Promise.all(options.flatMap((option) => option.getAnimations().map(({ finished }) => finished)))
    return options.map((option) => {
      const { left, top, bottom, width } = option.getBoundingClientRect()
      return { left, top, bottom, width }
    })
  })
}

async function pickUnderThumb(page: Page, name: string) {
  await page.waitForTimeout(doubleTapMs)
  const option = page.getByRole('button', { name, exact: true })
  await option.scrollIntoViewIfNeeded()
  const before = await placesOfOptions(page)
  const pressed = (await option.boundingBox())!
  const finger = { x: pressed.x + pressed.width / 2, y: pressed.y + pressed.height / 2 }
  await option.click()
  await expect(page.getByRole('status')).toBeInViewport({ ratio: 1 })
  const after = (await placesOfOptions(page)).slice(0, before.length)

  expect(after.map(({ left, width }) => ({ left, width }))).toEqual(before.map(({ left, width }) => ({ left, width })))
  expect(after.at(-1)!.bottom).toBeCloseTo(before.at(-1)!.bottom, 0)
  const slides = after.map(({ top }, index) => top - before[index].top)
  const keptPlace = slides.every((slide) => Math.abs(slide) < 1)
  if (!keptPlace) {
    expect(Math.min(...slides)).toBeGreaterThanOrEqual(-1)
    const reason = (await page.locator('[data-key-piece]').boundingBox())!
    expect(reason.y + reason.height).toBeGreaterThan(before[0].top)
  }
  const underFinger = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button, a')?.textContent ?? null, finger)
  expect(underFinger).toBeNull()
  return Math.round(before.at(-1)!.bottom)
}

async function learn(page: Page, count: number) {
  for (let i = 0; i < count; i++) await press(page, '下一個')
}

async function recall(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    await press(page, '看答案')
    await press(page, /想起來了/)
  }
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([])
}

async function expectMapHoldsItsPlace(page: Page) {
  await page.getByRole('button', { name: /^Part 1/ }).click()
  const tile = page.getByRole('button', { name: /^測試字首/, expanded: true })
  await tile.press('Enter')
  const closed = page.getByRole('button', { name: /^測試字首/, expanded: false })
  await expect(closed).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await expect(closed).toBeInViewport()
  await closed.press('Enter')
  await expect(page.getByRole('link', { name: /^sample-/ })).toBeInViewport()
}

async function expectEdgesMatchField(page: Page, isField: boolean) {
  await page.setViewportSize({ width: 390, height: 844 })
  const color = await page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('div'))
    probe.style.background = `var(${name})`
    const { backgroundColor } = getComputedStyle(probe)
    probe.remove()
    return backgroundColor
  }, isField ? '--field' : '--background')
  await expect(page.locator('html')).toHaveCSS('background-color', color)
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', color)
}

async function expectPressShows(page: Page, name: string) {
  const link = page.getByRole('link', { name, exact: true })
  await link.hover()
  await page.mouse.down()
  await expect(link).toHaveCSS('opacity', '0.7')
  await page.mouse.move(0, 0)
  await page.mouse.up()
  await expect(link).toHaveCSS('opacity', '1')
}

async function expectStartWithoutScrolling(page: Page) {
  const before = page.viewportSize()!
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '125%'))
  const start = (await page.getByRole('link', { name: '開始' }).boundingBox())!
  const nav = (await page.getByRole('navigation', { name: '主要' }).boundingBox())!
  expect(start.y + start.height).toBeLessThanOrEqual(nav.y)
  await expectAccessible(page)
  await page.evaluate(() => (document.documentElement.style.fontSize = ''))
  await page.setViewportSize(before)
}

async function onWideScreen(page: Page, check: () => Promise<void>) {
  const before = page.viewportSize()!
  await page.setViewportSize({ width: 1280, height: 800 })
  const nav = (await page.getByRole('navigation', { name: '主要' }).boundingBox())!
  const main = (await page.getByRole('main').boundingBox())!
  expect(nav.x + nav.width).toBeLessThan(main.x)
  await check()
  await expectAccessible(page)
  await page.setViewportSize(before)
}

async function expectAffixStaysBesideWords(page: Page) {
  await page.getByRole('link', { name: /^sample-/ }).click()
  const affix = page.getByRole('heading', { level: 1 })
  const word = page.getByRole('main').locator('summary').first()
  await expect(affix).toHaveText('sample-')
  await expect(word).toBeVisible()
  expect((await affix.boundingBox())!.x).toBeLessThan((await word.boundingBox())!.x)
  await page.setViewportSize({ width: 1280, height: 400 })
  await page.evaluate(() => scrollBy(0, 200))
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
  await expect(affix).toBeInViewport({ ratio: 1 })
  await page.goBack()
  await expect(page.getByRole('heading', { name: '全書' })).toBeVisible()
}

async function expectWordFillsScreen(page: Page) {
  await expect(page.getByRole('button', { name: '看答案' })).toBeVisible()
  const { field, header, footer } = await page.evaluate(() => {
    const place = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect
    return { field: place('main section'), header: place('main header'), footer: place('main footer') }
  })
  expect(field.top).toBeCloseTo(header.bottom, 0)
  expect(field.bottom).toBeCloseTo(footer.top, 0)
}

async function onSmallPhoneWithLargestText(page: Page, check: () => Promise<void>) {
  const before = page.viewportSize()!
  const scaleText = (size: string) => page.evaluate((fontSize) => document.documentElement.style.setProperty('font-size', fontSize), size)
  await page.setViewportSize({ width: 320, height: 640 })
  await scaleText('125%')
  await check()
  await scaleText('')
  await page.setViewportSize(before)
}

test('content is imported and learned for a day', async ({ page }) => {
  await page.getByRole('link', { name: '匯入單字檔和音檔' }).click()
  await page.getByLabel('單字檔和音檔').setInputFiles(files)
  await page.getByRole('link', { name: '看今天要學什麼' }).click()
  await page.getByText('調整每天的份').click()
  await page.getByRole('group', { name: '每天新單字' }).getByRole('radio', { name: /^5 個/ }).click()
  await expect(page.getByRole('heading', { name: '學 5 個新單字' })).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('link', { name: '挑出早就會的' }).click()
  await page.getByRole('checkbox').first().check()
  await expect(page.getByRole('status')).toHaveText('1 個存好了，不用再學')
  await expectAccessible(page)
  await page.getByRole('checkbox').first().uncheck()
  await expect(page.getByRole('status')).toBeEmpty()
  await openPlace(page, '今天')
  await expect(page.getByRole('heading', { name: '學 5 個新單字' })).toBeVisible()

  await expectStartWithoutScrolling(page)
  await expectEdgesMatchField(page, true)
  await expectPressShows(page, '全書')
  await page.getByRole('link', { name: '開始' }).click()
  await expectEdgesMatchField(page, true)
  await page.getByRole('button', { name: '播放發音' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-heard', /^0\.75/)
  await expectAccessible(page)
  await learn(page, 5)
  await page.setViewportSize({ width: 390, height: 844 })
  await expectWordFillsScreen(page)
  await expectAccessible(page)
  await recall(page, 5)
  await expect(page.getByRole('heading', { name: '今天的份做完了' })).toBeVisible()
  await expectAccessible(page)

  await backToToday(page)
  await expect(page.getByRole('link', { name: '讀第 1 集' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Five Samples/ })).toBeHidden()
  await onWideScreen(page, async () => {
    await expect(page.getByRole('link', { name: '讀第 1 集' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('progressbar', { name: '全書進度' })).toBeInViewport({ ratio: 1 })
  })
})

test('a story is found in the book, read and answered without a connection', async ({ page, context }) => {
  await openPlace(page, '全書')
  await expectMapHoldsItsPlace(page)
  await expectAccessible(page)
  await onWideScreen(page, () => expectAffixStaysBesideWords(page))
  await page.getByRole('button', { name: '短文', exact: true }).click()
  await page.getByText('延伸短文').click()
  await page.getByRole('link', { name: /Five Samples/ }).click()
  await expect(page.getByRole('button', { name: 'samplea' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'samplea' }).click()
  await expect(page.getByRole('region', { name: '查「samplea」' })).toContainText('燈塔')
  await expectAccessible(page)
  await page.getByRole('button', { name: '關閉' }).click()
  await page.getByRole('button', { name: '讀完了' }).click()
  await expect(page.getByRole('region', { name: '讀完了' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('link', { name: /^練習這篇的單字/ })).toBeInViewport({ ratio: 1 })
  await page.getByRole('link', { name: /^閱讀測驗/ }).click()
  await expect(page.getByRole('heading', { name: 'Where was the sample?' })).toBeVisible()
  await onSmallPhoneWithLargestText(page, async () => {
    expect((await page.getByRole('progressbar').boundingBox())!.width).toBeGreaterThan(120)
    for (const option of await page.locator('[data-reason] li').all()) await expect(option).toBeInViewport({ ratio: 1 })
  })
  await pickUnderThumb(page, 'In a bag')
  await expect(page.getByRole('status')).toHaveText('答錯了')
  await expect(page.getByRole('status')).toBeInViewport()
  await page.getByRole('button', { name: '看原文這一段' }).click()
  await expect(page.getByRole('paragraph').filter({ hasText: 'I found samplea on the table.' })).toBeVisible()
  await press(page, '看結果')
  await expect(page.getByRole('heading', { name: '1 題答對 0 題' })).toBeVisible()
  await press(page, '回到短文', 'link')
  await page.getByRole('link', { name: /^段落填空/ }).click()
  await page.getByRole('button', { name: /^1，還沒填的格子/ }).click()
  await expect(page.getByRole('heading', { name: '第 1 格' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: '第 1 格' })).toBeHidden()
  await page.getByRole('button', { name: /^1，還沒填的格子/ }).click()
  await press(page, 'found')
  await press(page, 'at')
  await press(page, '對答案')
  await expect(page.getByRole('heading', { name: '2 格答對 1 格' })).toBeVisible()
  await expect(page.getByText('在桌面上用 on。')).toBeVisible()
  await expectAccessible(page)
  await press(page, '回到短文', 'link')
  await context.setOffline(false)
  await openPlace(page, '今天')
  await expect(page.getByRole('heading', { name: '今天的份做完了' })).toBeVisible()

  await page.getByRole('link', { name: '讀第 1 集' }).click()
  await page.getByRole('button', { name: '讀完了' }).click()
  await expect(page.getByText('連載小說第 2 集：再學 4 個單字就能讀')).toBeVisible()
})

test('derivatives picked without a connection are remembered afterwards', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.getByRole('link', { name: `練這 ${derivatives.length} 個` }).click()
  await expect(page.getByRole('heading', { name: '衍生、同義字' })).toBeInViewport()
  await expectAccessible(page)
  await page.getByRole('button', { name: /選意思/ }).click()
  await expectAccessible(page)
  await context.setOffline(true)
  const placesOfLastOption = new Set<number>()
  for (let i = 0; i < derivatives.length; i++) {
    const heading = await page.getByRole('heading', { level: 1 }).textContent()
    const { meaning } = derivatives.find(({ term }) => heading?.includes(term))!
    placesOfLastOption.add(await pickUnderThumb(page, meaning))
    await expect(page.getByRole('status')).toHaveText('答對了')
    await expect(page.getByRole('button', { name: '下一個' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: '播放發音' })).toBeInViewport({ ratio: 1 })
    await press(page, '下一個')
  }
  expect(placesOfLastOption.size).toBe(1)
  await expect(page.getByRole('heading', { name: `${derivatives.length} 個都一次就記得了` })).toBeVisible()
  await expectAccessible(page)
  await context.setOffline(false)
  await page.waitForTimeout(doubleTapMs)
  await backToToday(page)
  await expect(page.getByRole('heading', { name: '全書進度' })).toBeVisible({ timeout: 40_000 })
  await expect(page.getByRole('link', { name: /練這/ })).toBeHidden()
  await openPlace(page, '練習')
  await expect(page.getByRole('heading', { name: '練習', exact: true })).toBeVisible()
  await expectAccessible(page)
  await openPlace(page, '紀錄')
  await onWideScreen(page, () => expect(page.getByText('28', { exact: true })).toBeInViewport({ ratio: 1 }))
  await page.getByText('各種練習的成績').click()
  await expect(page.getByText(new RegExp(`^記得的衍生字、同義字${derivatives.length} / `))).toBeVisible({ timeout: 40_000 })
})

async function expectSavedForOffline(page: Page) {
  await expect.poll(() => page.evaluate(async () => {
    const saved = await (await caches.open('app-shell')).keys()
    const isComplete = saved.some(({ url }) => url.includes('/assets/later-pages')) && saved.some(({ url }) => new URL(url).pathname === '/')
    return isComplete && Boolean(await caches.match('/copies/offline-copy'))
  })).toBe(true)
}

test('a text that was never opened can be read after reopening without a connection', async ({ page }) => {
  await expect(page.getByRole('link', { name: '全書' })).toBeVisible()
  await expectSavedForOffline(page)
  await page.route('**/api/**', (route) => route.abort('internetdisconnected'))
  await page.goto('/book?q=samplec')
  await expect(page.getByText('找到 1 個單字。')).toBeVisible()
  await page.getByRole('searchbox').fill('Later')
  await page.getByRole('link', { name: /Later Samples/ }).click()
  await page.getByRole('button', { name: 'samplec' }).click()
  await expect(page.getByRole('region', { name: /^查「/ })).toContainText('雨傘')
})

test('every page opens after reopening without a connection', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot reopen a page offline in WebKit')
  await expect(page.getByRole('link', { name: '全書' })).toBeVisible()
  await expectSavedForOffline(page)
  await context.setOffline(true)
  for (const [path, heading] of [['/book', '全書'], ['/learned', '練習'], ['/calendar', '學習紀錄'], ['/affixes', '字首字根一覽表'], ['/import', '匯入與備份']]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
  }
  await context.setOffline(false)
})

async function expectLookupBesideText(page: Page, headword: string) {
  const phone = page.viewportSize()!
  await page.setViewportSize({ width: 1280, height: 800 })
  const tapped = page.getByRole('button', { name: headword, exact: true }).first()
  await tapped.scrollIntoViewIfNeeded()
  const before = await tapped.boundingBox()
  await tapped.click()
  const lookup = page.getByRole('region', { name: `查「${headword}」` })
  await expect(lookup.locator('details[open]')).toBeVisible()
  const [after, beside] = await Promise.all([tapped.boundingBox(), lookup.boundingBox()])
  expect(after).toEqual(before)
  expect(beside!.x).toBeGreaterThan(before!.x + before!.width)
  expect(beside!.y).toBeLessThan(400)
  await page.keyboard.press('Escape')
  await expect(lookup).toBeHidden()
  await page.setViewportSize(phone)
  await expect.poll(() => page.evaluate(() => Boolean(history.state?.isPanel))).toBe(false)
}

test('an own article marks words from the book and can be deleted', async ({ page }) => {
  await openPlace(page, '全書')
  await page.getByRole('link', { name: '貼上自己找的英文文章' }).click()
  await page.getByLabel('標題').fill('My Notes')
  const filler = 'It was a quiet day and nobody came. '.repeat(15)
  await page.getByLabel('內文').fill(['There is a sampleb here.', 'We saw samplec there.', 'They took sampled home.'].map((sentence) => filler + sentence).join('\n\n'))
  await page.getByRole('button', { name: '存起來讀' }).click()
  await page.getByRole('button', { name: 'sampleb' }).click()
  await expect(page.getByRole('region', { name: '查「sampleb」' })).toContainText('地毯')
  await page.getByRole('region', { name: '查「sampleb」' }).locator('summary').click()
  await page.getByRole('button', { name: '關閉' }).click()
  await expect.poll(() => page.evaluate(() => Boolean(history.state?.isPanel))).toBe(false)
  await expectLookupBesideText(page, 'sampleb')
  await page.getByRole('button', { name: '讀完了' }).click()
  await page.getByRole('link', { name: /^文意選填/ }).click()
  await page.getByRole('button', { name: /^1，還沒填的格子/ }).click()
  await press(page, 'samplec')
  await expect(page.getByRole('heading', { name: '第 2 格' })).toBeVisible()
  await expect(page.getByText('還剩 2 格')).toBeInViewport({ ratio: 1 })
  const [blank, choices] = await Promise.all([page.getByRole('button', { name: /^2，還沒填的格子/ }).boundingBox(), page.getByRole('region', { name: '第 2 格' }).boundingBox()])
  expect(blank!.y).toBeGreaterThan(0)
  expect(blank!.y + blank!.height).toBeLessThan(choices!.y)
  await press(page, 'sampleb')
  await press(page, 'sampled')
  await press(page, '對答案')
  await expect(page.getByRole('heading', { name: '3 格答對 1 格' })).toBeVisible()
  await page.getByRole('button', { name: '明天複習填錯的 2 個' }).click()
  await expect(page.getByText('明天會先複習這幾個')).toBeVisible()
  await press(page, '回到短文', 'link')
  await expect(page.getByRole('link', { name: /^文意選填.*做完了/ })).toBeInViewport()
  await page.goto('/book')
  await page.getByRole('searchbox').fill('sampleb')
  await page.locator('summary', { hasText: 'sampleb' }).click()
  await page.locator('summary', { hasText: /還有 \d+ 句/ }).click()
  await page.getByRole('link', { name: '你貼的文章：My Notes' }).click()
  await press(page, '刪除這篇')
  await press(page, '復原')
  await press(page, '刪除這篇')
  await expect(page.getByRole('button', { name: '復原' })).toBeInViewport({ ratio: 1 })
  await openPlace(page, '全書')
  await expect(page.getByRole('heading', { name: '全書' })).toBeVisible()
  await page.getByRole('button', { name: /^我的文章/ }).click()
  await press(page, '復原')
  await expect(page.getByRole('link', { name: /^My Notes/ })).toBeVisible()
})

test.describe('without a service worker', () => {
  test.use({ serviceWorkers: 'block' })

  test('a page whose file is gone after a new release opens by itself', async ({ page }) => {
    let isNewVersion = false
    let timesGone = 0
    await page.route('**/assets/later-pages*.js', (route) => {
      if (isNewVersion) return route.continue()
      timesGone++
      return route.fulfill({ status: 404 })
    })
    await page.reload()
    await expect.poll(() => timesGone).toBe(1)
    page.on('request', (request) => (isNewVersion ||= request.isNavigationRequest()))
    await openPlace(page, '練習')
    await expect(page.getByRole('heading', { name: '練習', exact: true })).toBeVisible()
    expect(isNewVersion).toBe(true)
  })

  test('the next morning starts without a connection', async ({ page }) => {
    await page.getByText('調整每天的份').click()
    await page.getByRole('group', { name: '每天新單字' }).getByRole('radio', { name: /^5 個/ }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('tomorrow-round'))).toContain('samplef')
    await page.route('**/api/**', (route) => route.abort())
    await page.clock.setSystemTime(Date.now() + oneDayMs)
    await page.reload()
    await expect(page.getByText('離線也可以學')).toBeVisible({ timeout: 20_000 })
    await page.getByRole('link', { name: '開始' }).click()
    await recall(page, 2)
    await expect(page.getByRole('button', { name: '下一個' })).toBeVisible()
  })
})

test('a round goes on without a connection and is saved afterwards', async ({ page, context }) => {
  await page.getByRole('button', { name: '再學 5 個新單字' }).click()
  await expect(page.getByRole('button', { name: '下一個' })).toBeVisible()
  await context.setOffline(true)
  await press(page, /早就會了/)
  await press(page, '復原')
  await press(page, /早就會了/)
  await learn(page, 4)
  await recall(page, 4)
  await expect(page.getByRole('status')).toContainText('現在連不上網站')
  await expect(page.getByText('另外 1 個早就會了')).toBeVisible()
  await page.waitForTimeout(doubleTapMs)
  await backToToday(page)
  await expect(page.getByRole('heading', { name: '這一輪做完了' })).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByRole('heading', { name: '整本書學完了' })).toBeVisible({ timeout: 40_000 })

  await openPlace(page, '全書')
  await page.getByRole('searchbox', { name: '搜尋單字' }).fill('samplef')
  await page.locator('summary').filter({ hasText: '早就會' }).click()
  await page.getByRole('button', { name: '其實不會，明天考我' }).click()
  await page.getByRole('button', { name: '好，明天考我' }).click()
  await expect(page.getByText('明天會考你這個單字。')).toBeVisible()
})
