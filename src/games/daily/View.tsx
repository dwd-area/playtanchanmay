import type { GameViewProps } from '../types';
import { CHI, CAN, dayCanChi, hourRange, luckyHours, solarToLunar } from '../fortune/astro';
import { dailyReading, totalStars } from '../fortune/daily';
import { fmt } from '../fortune/content';
import { dayKey } from '../fortune/rand';
import { btn, Card, Frame, Stars, Tag, useFx } from '../fortune/ui';
import type { DailyAction, DailyState } from './logic';

export function DailyView({ state, me, dispatch, names = {} }: GameViewProps<DailyState, DailyAction>) {
  const fx = useFx();
  const L = fx.daily;
  const now = new Date();
  const day = dayKey(now);
  const r = dailyReading(me, day);
  const lunar = solarToLunar(now.getDate(), now.getMonth() + 1, now.getFullYear());
  const dc = dayCanChi(now.getDate(), now.getMonth() + 1, now.getFullYear());
  const stars = totalStars(r);
  const sharedToday = state.shared[me]?.day === day;
  const board = Object.entries(state.shared)
    .filter(([, v]) => v.day === day)
    .sort((a, b) => b[1].stars - a[1].stars);
  const rows: [string, string, number][] = [
    [L.love, L.loveLines[r.love], r.stars[0]],
    [L.money, L.moneyLines[r.money], r.stars[1]],
    [L.work, L.workLines[r.work], r.stars[2]],
    [L.vibe, L.vibeLines[r.vibe], r.stars[3]],
  ];

  return (
    <Frame>
      <Card>
        <h2 className="font-display text-lg">{fmt(L.title, { name: names[me] ?? '' })}</h2>
        <p className="text-sm">
          <Tag kind="fun" /> {L.overall[r.overall]}
        </p>
        <ul className="space-y-1 text-sm">
          {rows.map(([k, line, n]) => (
            <li key={k}>
              <b>{k}</b> <Stars n={n} /> — {line}
            </li>
          ))}
        </ul>
        <p className="text-sm">
          {L.luckyColour}: <b>{L.colours[r.colour]}</b> · {L.luckyNumber}: <b>{r.number}</b>
        </p>
        <p className="text-sm">
          {L.advice}: {L.adviceLines[r.advice]}
        </p>
        <p className="text-xs text-muted">{L.same}</p>
      </Card>

      <Card>
        <p className="text-sm">
          <Tag kind="tradition" /> {fmt(L.lunar, { d: lunar.day, m: lunar.month, y: lunar.year, leap: lunar.leap ? L.leap : '' })}
        </p>
        <p className="text-sm">{fmt(L.dayName, { can: CAN[dc.can], chi: CHI[dc.chi] })}</p>
        <p className="text-sm">
          {L.hours}: {luckyHours(dc.chi).map((c) => `${CHI[c]} (${hourRange(c)})`).join(', ')}
        </p>
      </Card>

      <Card>
        <button className={btn} disabled={sharedToday} onClick={() => dispatch({ type: 'share', day, stars })}>
          {sharedToday ? fx.shared : fx.share}
        </button>
        <h3 className="text-sm font-bold">{L.ranking}</h3>
        {board.length === 0 ? (
          <p className="text-sm text-muted">{fx.nobody}</p>
        ) : (
          <ol className="list-decimal pl-5 text-sm">
            {board.map(([id, v]) => (
              <li key={id}>
                {names[id] ?? '?'} {id === me ? fx.you : ''} — {v.stars}/20 <Stars n={Math.round(v.stars / 4)} />
              </li>
            ))}
          </ol>
        )}
      </Card>
    </Frame>
  );
}
