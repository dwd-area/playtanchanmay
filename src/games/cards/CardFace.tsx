import { RANK_LABELS, rankOf, SUIT_LABELS, suitOf } from './cards';

interface Props {
  card: number;
  selected?: boolean;
  small?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

/** One playing card, drawn with CSS. Red suits are red; the card is white in every theme so it always reads well. */
export function CardFace({ card, selected, small, disabled, onClick }: Props) {
  const red = suitOf(card) >= 2;
  const label = `${RANK_LABELS[rankOf(card)]}${SUIT_LABELS[suitOf(card)]}`;
  const size = small ? 'h-12 w-8 text-xs' : 'h-[4.5rem] w-12 text-sm sm:h-20 sm:w-14';
  const cls = `relative inline-flex ${size} shrink-0 select-none flex-col items-start justify-between rounded-md border border-black/30 bg-white p-1 font-bold leading-none shadow ${
    red ? 'text-red-600' : 'text-slate-900'
  } ${selected ? '-translate-y-2 ring-2 ring-primary' : ''} ${disabled ? 'opacity-60' : ''}`;
  const face = (
    <>
      <span>{RANK_LABELS[rankOf(card)]}</span>
      <span className={small ? 'self-center text-base' : 'self-center text-2xl'}>{SUIT_LABELS[suitOf(card)]}</span>
    </>
  );
  return onClick ? (
    <button type="button" aria-label={label} aria-pressed={selected} disabled={disabled} className={cls} onClick={onClick}>
      {face}
    </button>
  ) : (
    <span role="img" aria-label={label} className={cls}>
      {face}
    </span>
  );
}
