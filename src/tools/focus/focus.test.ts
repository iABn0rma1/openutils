import { describe, expect, it } from 'vitest'
import { addDays, addHabit, addTask, choose, clock, dayOf, duration, finish, fresh, lastDays, leftOf, mark, pause, readDay, removeTask, sample, setMode, setSettings, settle, start, stats, streak, tick, weekday, type Day } from './day'

const T = new Date(2026, 11, 28, 10).getTime()
const min = 60_000
const today = '2026-12-28'

describe('days', () => {
  it('counts across months, leap days and clock changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(lastDays('2026-03-30', 3)).toEqual(['2026-03-28', '2026-03-29', '2026-03-30'])
    expect(weekday(today, 'long')).toBe('Monday')
  })
  it('uses local time', () => expect(dayOf(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05'))
})

describe('the timer', () => {
  it('runs, pauses and goes on without losing time', () => {
    let d = start(fresh(), T)
    expect(clock(leftOf(d.timer, T))).toBe('25:00')
    expect(clock(leftOf(d.timer, T + 1))).toBe('25:00')
    d = pause(d, T + 10 * min)
    expect(leftOf(d.timer, T + 99 * min)).toBe(15 * min)
    d = start(d, T + 60 * min)
    expect(d.timer).toMatchObject({ startedAt: T, endAt: T + 75 * min })
    expect(settle(d, T + 75 * min - 1)).toBe(d)
    expect(settle(d, T + 75 * min).log).toMatchObject([{ minutes: 25, id: T, day: today }])
  })
  it('records a session that ended while the page was closed, once, at its real time', () => {
    const d = settle(start(fresh(), T), T + 600 * min)
    expect(d.log).toHaveLength(1)
    expect(d.log[0].minutes).toBe(25)
    expect(d.timer).toMatchObject({ mode: 'short', endAt: null, left: 5 * min })
  })
  it('gives two tabs the same answer', () => {
    const d = start(fresh(), T)
    expect(settle(d, T + 26 * min)).toEqual(settle(d, T + 90 * min))
    const again = { ...d, log: settle(d, T + 26 * min).log }
    expect(finish(again, T + 25 * min).log).toHaveLength(1)
  })
  it('takes a long break after four sessions, then starts counting again', () => {
    let d = fresh()
    const seen: string[] = []
    for (let i = 0, now = T; i < 10; i++, now += 60 * min) {
      seen.push(d.timer.mode)
      d = settle(start(d, now), now + 30 * min)
    }
    expect(seen.join(' ')).toBe('focus short focus short focus short focus long focus short')
    expect(d.log).toHaveLength(5)
  })
  it('records only the minutes that passed when stopped early', () => {
    expect(finish(start(fresh(), T), T + 12.5 * min).log[0].minutes).toBe(12.5)
    const quick = finish(start(fresh(), T), T + 30_000)
    expect([quick.log.length, quick.timer.mode, quick.timer.round]).toEqual([0, 'focus', 0])
    expect(finish(fresh(), T).log).toHaveLength(0)
  })
  it('starts the next part from now, not from the past, when it runs on by itself', () => {
    const d = settle(start(setSettings(fresh(), { auto: true }), T), T + 500 * min)
    expect(d.timer).toMatchObject({ mode: 'short', endAt: T + 505 * min })
    expect(d.log).toHaveLength(1)
  })
  it('never bends a session that has begun', () => {
    const d = setSettings(start(fresh(), T), { focus: 50 })
    expect(d.timer.total).toBe(25 * min)
    expect(setMode(d, 'focus').timer.total).toBe(50 * min)
    expect(setSettings(fresh(), { focus: 50 }).timer.left).toBe(50 * min)
  })
  it('copes with a clock that was set back', () => expect(leftOf(start(fresh(), T).timer, T - 60 * min)).toBe(25 * min))
  it('writes long times', () => expect([clock(0), clock(1), clock(59_001), clock(180 * min)]).toEqual(['00:00', '00:01', '01:00', '180:00']))
})

describe('tasks and habits', () => {
  it('focuses on the first task and moves on when it is done', () => {
    let d = addTask(addTask(fresh(), '  Write   it '), 'Send it')
    expect(d.tasks.map((t) => t.text)).toEqual(['Write it', 'Send it'])
    expect(d.timer.task).toBe('i1')
    d = tick(d, 'i1', today)
    expect([d.tasks[0].done, d.timer.task]).toEqual([today, 'i2'])
    expect(tick(d, 'i1', today).tasks[0].done).toBe('')
    expect(choose(d, 'i2').timer.task).toBe('')
    expect(removeTask(d, 'i2').timer.task).toBe('')
    expect(addTask(d, '   ')).toBe(d)
  })
  it('never gives a new task the id of an old session', () => {
    const d: Day = { ...fresh(), log: [{ id: 1, day: today, minutes: 5, task: 'i2', name: 'Old' }] }
    expect(addTask(d, 'New').tasks[0].id).not.toBe('i2')
  })
  it('marks habits on and off', () => {
    const d = mark(addHabit(fresh(), 'Walk'), 'i1', today)
    expect(d.habits[0].days).toEqual([today])
    expect(mark(d, 'i1', today).habits[0].days).toEqual([])
  })
})

describe('numbers', () => {
  it('counts a row of days, and lets today still be open', () => {
    const row = lastDays(today, 3)
    expect([streak(row, today), streak(row.slice(0, 2), today), streak(row.slice(0, 1), today), streak([], today)]).toEqual([3, 2, 0, 0])
  })
  it('adds up days and tasks', () => {
    const s = stats({ ...fresh(), log: [{ id: 1, day: today, minutes: 25, task: '', name: 'A' }, { id: 2, day: today, minutes: 10.5, task: '', name: 'B' }, { id: 3, day: '2026-12-20', minutes: 50, task: '', name: 'B' }, { id: 4, day: '2025-01-01', minutes: 99, task: '', name: 'C' }] }, today)
    expect(s.today).toEqual({ day: today, minutes: 35.5, sessions: 2 })
    expect([s.week, s.streak, s.days.length]).toEqual([35.5, 1, 14])
    expect(s.tasks).toEqual([{ name: 'B', minutes: 60.5 }, { name: 'A', minutes: 25 }])
  })
  it('writes durations', () => expect([duration(0), duration(59.6), duration(60), duration(135)]).toEqual(['0 min', '1 h', '1 h', '2 h 15 min']))
})

describe('stored data', () => {
  it('survives a round trip, also while running', () => {
    expect(readDay(JSON.parse(JSON.stringify(sample(today))))).toEqual(sample(today))
    const d = start(addTask(fresh(), 'x'), T)
    expect(readDay(JSON.parse(JSON.stringify(d)))).toEqual(d)
  })
  it('refuses or repairs the rest', () => {
    for (const v of [null, 4, 'x', {}, { tasks: [] }]) expect(readDay(v)).toBeNull()
    const d = readDay({
      settings: { focus: 1e9, short: 'x', goal: -4, sound: 'no' }, tasks: [{ id: 'a', text: 'A', done: 'yesterday' }, { id: 'a', text: 'B' }, { id: 'c', text: ' ' }, 3], habits: [{ id: 'h', name: 'H', days: [today, today, 'x', 5, '2026-99-99'] }],
      log: [{ id: 1, day: today, minutes: 1e9 }, { id: 2, day: today, minutes: 5 }, { id: 2, day: today, minutes: 5 }], timer: { mode: 'nap', total: 5, left: 9, endAt: 'x', startedAt: null, round: 99, task: 'zz' },
    })!
    expect(d.settings).toMatchObject({ focus: 180, short: 5, goal: 5, sound: true })
    expect(d.tasks).toEqual([{ id: 'a', text: 'B', done: '' }])
    expect(d.habits[0].days).toEqual([today])
    expect(d.log).toHaveLength(1)
    expect(d.timer).toMatchObject({ mode: 'focus', total: 180 * min, endAt: null, task: '', round: 12 })
  })
})
