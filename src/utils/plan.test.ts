import { describe, expect, it } from 'vitest'
import type { Place } from '../types/hud'
import { readSpots, searchUrl } from './geocode'
import { planRequest, readDue, readPlan } from './plan'

const work: Place = { id: 'uuid-1', kind: 'work', name: 'Office', location: { lng: -46.65, lat: -23.56 } }
const due = '2026-12-17T21:00:00.000Z'
/** A Thursday. */
const time = new Date(2026, 11, 17, 9, 5).getTime()

describe('planRequest', () => {
  it('sends the date and the names of places, never where they are', () => {
    const request = planRequest('  call Ana ', [work], time)
    expect(request.text).toBe('call Ana')
    expect(request.today).toBe('thursday 2026-12-17 09:05')
    expect(request.places).toEqual([{ id: 's1', name: 'Office', kind: 'work' }])
    expect(JSON.stringify(request)).not.toContain('46.65')
  })
})

describe('readDue', () => {
  const at = (day: number, hour: number, minute = 0) =>
    new Date(2026, 11, day, hour, minute).toISOString()

  it('works out the date from what the player said', () => {
    expect(readDue('today', '20:00', time)).toBe(at(17, 20))
    expect(readDue('tomorrow', '15:30', time)).toBe(at(18, 15, 30))
    expect(readDue('friday', null, time)).toBe(at(18, 18))
    expect(readDue('monday', '09:00', time)).toBe(at(21, 9))
    expect(readDue('wednesday', null, time)).toBe(at(23, 18))
    expect(readDue('thursday', null, time)).toBe(at(24, 18))
    expect(readDue('2026-12-31', '8:00', time)).toBe(at(31, 8))
  })

  it('handles a time alone, a day with no time left and nonsense', () => {
    expect(readDue(null, '15:00', time)).toBe(at(17, 15))
    expect(readDue(null, '08:00', time)).toBe(at(18, 8))
    expect(readDue('today', null, new Date(2026, 11, 17, 19).getTime())).toBeNull()
    expect(readDue(null, null, time)).toBeNull()
    expect(readDue('someday', '10:00', time)).toBeNull()
  })
})

describe('readPlan', () => {
  it('links missions to saved places, suggested places and the base', () => {
    const plan = readPlan(
      {
        places: [
          { id: 's1', kind: 'work', name: 'Office', search: null },
          { id: 'n1', kind: 'health', name: 'Clinic', search: 'Clinic, 10 Main St' },
        ],
        missions: [
          { title: 'Report', category: 'work', day: 'tomorrow', time: '15:00', size: 'major', place: 's1', notes: null },
          { title: 'Checkup', category: 'health', day: null, time: null, size: 'quick', place: 'n1', notes: 'Bring exams' },
          { title: 'Call Ana', category: 'errand', day: null, time: null, size: 'quick', place: null, notes: null },
        ],
      },
      [work],
      time,
      due,
    )
    expect(plan.places.map((p) => p.key)).toEqual(['n1'])
    expect(plan.missions.map((m) => m.at)).toEqual([
      { type: 'place', placeId: 'uuid-1' },
      { type: 'new', key: 'n1' },
      { type: 'base' },
    ])
    expect(plan.missions[0].draft.dueAt).toBe(new Date(2026, 11, 18, 15).toISOString())
    expect(plan.missions[0].draft.rewardCash).toBe(350)
    expect(plan.missions[1].draft).toMatchObject({ dueAt: due, notes: 'Bring exams' })
  })

  it('survives answers that make no sense', () => {
    expect(readPlan(null, [], time, due)).toEqual({ places: [], missions: [] })
    expect(readPlan({ places: 'x', missions: [null, {}, 3] }, [], time, due)).toEqual({ places: [], missions: [] })
    const plan = readPlan(
      {
        places: [
          { id: 'n1', kind: 'castle', name: 5 },
          { id: 'n1', kind: 'home', name: 'Twice' },
        ],
        missions: [{ title: 'a'.repeat(200), category: '?', day: 'soon', time: 'late', size: 'epic', place: 's9' }],
      },
      [work],
      time,
      due,
    )
    expect(plan.places).toEqual([{ key: 'n1', kind: 'other', name: '', search: null }])
    expect(plan.missions[0].at).toEqual({ type: 'base' })
    expect(plan.missions[0].draft).toMatchObject({ category: 'errand', dueAt: due, rewardCash: 200 })
    expect(plan.missions[0].draft.title).toHaveLength(80)
  })
})

describe('address search', () => {
  it('shares only a rough position and leaves transit stops out', () => {
    const url = new URL(searchUrl('Rua A, 10', { lng: -46.6388, lat: -23.5489 }))
    expect(url.searchParams.get('lat')).toBe('-23.5')
    expect(url.searchParams.get('lon')).toBe('-46.6')
    expect(url.searchParams.getAll('osm_tag')).toContain('!highway:bus_stop')
  })

  it('describes each spot once, even without a name', () => {
    const geometry = { coordinates: [-46, -23] as [number, number] }
    const clinic = {
      properties: { name: 'Clinic', street: 'Rua A', housenumber: '10', city: 'São Paulo', state: 'São Paulo' },
      geometry,
    }
    const house = { properties: { street: 'Rua B', housenumber: '7', city: 'Campinas' }, geometry }
    expect(readSpots([clinic, clinic, house, { properties: {}, geometry }])).toEqual([
      { name: 'Clinic', address: 'Rua A, 10, São Paulo', lng: -46, lat: -23 },
      { name: 'Rua B, 7', address: 'Campinas', lng: -46, lat: -23 },
    ])
  })
})
