import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CROSS_REFS, READING_PLANS } from '@/lib/bible/study';
import type { LiturgicalDayInfo } from '@/lib/liturgy/calendar';

const data = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8'));
const days: Record<string, LiturgicalDayInfo> = data('liturgical-calendar');
function day(iso: string) {
  const row = days[iso];
  if (!row) throw new Error(`Missing date: ${iso}`);
  return row;
}
it('covers every civil date and standardizes Latin labels', () => {
  expect(Object.keys(days)).toHaveLength(1096);
  for (let t = Date.UTC(2026,0,1); t < Date.UTC(2029,0,1); t += 86400000) {
    const iso = new Date(t).toISOString().slice(0,10);
    const d = day(iso);
    expect(d.date).toBe(iso);
    expect(d.rankNameLa).toMatch(/^[A-Z]/);
    expect(d.nameLa).not.toMatch(/[æœj]/i);
    expect(d.isSunday).toBe(new Date(t).getUTCDay() === 0);
  }
});
it('tracks the General Roman Thursday observances and movable feasts', () => {
  const offsets = [
    [-46,'ash_wednesday','violet'],[-7,'palm_sunday_of_the_passion_of_the_lord','red'],
    [-3,'holy_thursday','white'],[-2,'friday_of_the_passion_of_the_lord','red'],[-1,'holy_saturday','white'],
    [0,'easter_sunday','white'],[39,'ascension_of_the_lord','white'],[49,'pentecost_sunday','red'],
    [60,'most_holy_body_and_blood_of_christ','white'],
  ] as const;
  for (const [easter,advent] of [['2026-04-05','2026-11-29'],['2027-03-28','2027-11-28'],['2028-04-16','2028-12-03']] as const) {
    const shift = (iso:string,n:number) => day(new Date(Date.parse(iso)+86400000*n).toISOString().slice(0,10));
    for (const [n,id,color] of offsets) expect(shift(easter,n)).toMatchObject({id,color});
    expect(day(easter).season).toBe('EASTER_TIME');
    expect(day(advent).id).toBe('advent_1_sunday');
    expect(shift(advent,-7).nameLa).toContain('Universorum Regis');
    for (const date of ['01-01','08-15','11-01','12-08','12-25']) expect(day(`${easter.slice(0,4)}-${date}`).rank).toBe('SOLEMNITY');
  }
});
it('uses each planned chapter once in catalogue order, without invented votes', () => {
  const books: {id:string; chapters:number}[] = data('bible/catalog').books;
  const nt = books.findIndex(b => b.id==='MAT');
  const groups = [books.slice(nt,nt+4),books.filter(b=>b.id==='PSA'),books.slice(nt),books];
  expect(READING_PLANS.map(p=>p.days)).toEqual([30,30,90,365]);
  READING_PLANS.forEach((plan,i)=>{
    expect(plan.schedule).toHaveLength(plan.days);
    expect(plan.schedule.every(day=>day.length>0)).toBe(true);
    expect(plan.schedule.flat()).toEqual(groups[i]!.flatMap(b=>Array.from({length:b.chapters},(_,j)=>`${b.id} ${j+1}`)));
  });
  expect(Object.keys(CROSS_REFS)).toHaveLength(6);
  for (const entry of Object.values(CROSS_REFS).flat()) {
    expect(entry).not.toHaveProperty('votes');
    const [book,chapter] = entry.ref.split(/[ :]/);
    expect(books.find(b=>b.id===book)?.chapters).toBeGreaterThanOrEqual(Number(chapter));
  }
});
it('pairs the fifth sorrow with the beloved disciple and retains the Office source', () => {
  const m = data('starter/seven-sorrows').groups[4].meditation;
  expect(m.la).toContain('discipulum dilectum');
  expect(m.laAccented.normalize('NFD').replace(/\p{M}/gu,'')).toBe(m.la);
  const office = data('office/office-pack');
  expect(Object.keys(office.commons)).toHaveLength(29);
  expect(office.psalms['20'].verses[0].en).toContain('In thy strength, O Lord');
  for (const pack of [office,data('starter/office-starter')]) {
    expect(pack.sourceLicense).toContain('Douay-Rheims');
    expect(pack.sourceLicense).toContain('Divinum Officium');
  }
});
