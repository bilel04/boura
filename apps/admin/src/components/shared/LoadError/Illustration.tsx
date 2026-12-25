import type { ReactNode } from "react";
import type { LoadErrorState } from "./useLoadFailure";

const PETAL = "fill-rose stroke-mauve [stroke-width:1.2]";
const LEAF = "fill-primary-hover opacity-85";

const Shadow = () => <ellipse cx="72" cy="148" rx="46" ry="5" className="fill-rose" />;

const Water = ({ d }: { d: string }) => <path d={d} className="fill-illustration-water" />;

const Stem = ({ d }: { d: string }) => (
  <path d={d} fill="none" strokeWidth="2.4" strokeLinecap="round" className="stroke-primary" />
);

const Glass = () => (
  <path
    d="M48 100H96M51 100L56 146H88L93 100"
    fill="none"
    strokeWidth="1.8"
    strokeLinejoin="round"
    strokeLinecap="round"
    className="stroke-mauve"
  />
);

/** La fleur penchée de « injoignable » et de la tentative. */
const Flower = () => (
  <>
    <Stem d="M72 144C72 116 68 98 70 82C71 72 76 68 82 70" />
    <path d="M70 100C58 96 48 98 44 108C55 114 66 110 70 100Z" className={LEAF} />
    <path d="M70 90C78 80 90 80 96 86C89 95 78 96 70 90Z" className={LEAF} />
    <g className={PETAL}>
      <ellipse cx="86" cy="64.45" rx="4.75" ry="6.65" />
      <ellipse cx="94.55" cy="71.1" rx="6.65" ry="4.75" />
      <ellipse cx="90.75" cy="80.6" rx="4.75" ry="6.65" />
      <ellipse cx="81.25" cy="80.6" rx="4.75" ry="6.65" />
      <ellipse cx="77.45" cy="71.1" rx="6.65" ry="4.75" />
    </g>
    <circle cx="86" cy="73" r="3.8" className="fill-primary" />
  </>
);

const Drop = ({ className }: { className: string }) => (
  <path
    d="M0 -7C3.6 -2.4 5.4 .4 5.4 2.8a5.4 5.4 0 0 1-10.8 0C-5.4 .4-3.6-2.4 0-7Z"
    strokeWidth="1.4"
    className={`fill-illustration-water stroke-primary-hover ${className}`}
  />
);

const DRAWINGS: Record<LoadErrorState | "retrying", ReactNode> = {
  offline: (
    <>
      <Stem d="M72 144C72 112 70 82 82 72C90 66 98 72 97 82" />
      <path d="M71 98C60 100 50 108 49 120C61 118 70 110 71 98Z" className={LEAF} />
      <path d="M97 80C88 84 87 96 92 102C96 106 102 106 105 101C109 93 105 83 97 80Z" className={PETAL} />
      <path d="M90 86C93 82 101 82 104 86L97 80Z" className="fill-primary" />
      <Glass />
    </>
  ),
  unreachable: (
    <>
      <Water d="M53.4 122H90.6L88 146H56Z" />
      <Flower />
      <Glass />
      <g transform="translate(40 50)">
        <Drop className="motion-safe:animate-drop-wait" />
      </g>
      <path
        d="M40 66v4M40 76v4M40 86v4"
        strokeWidth="1.4"
        strokeLinecap="round"
        className="stroke-primary-hover opacity-50"
      />
    </>
  ),
  server: (
    <>
      <Water d="M52.5 114H91.5L88 146H56Z" />
      <Stem d="M72 144C72 112 74 90 70 62" />
      <path d="M72 102C60 102 51 95 50 85C62 84 71 91 72 102Z" className={LEAF} />
      <g className={PETAL}>
        <ellipse cx="70" cy="45.65" rx="5.75" ry="8.05" />
        <ellipse cx="75.75" cy="65.2" rx="5.75" ry="8.05" />
        <ellipse cx="64.25" cy="65.2" rx="5.75" ry="8.05" />
        <ellipse cx="59.65" cy="53.7" rx="8.05" ry="5.75" />
      </g>
      <circle cx="70" cy="56" r="4.6" className="fill-primary" />
      <ellipse cx="111" cy="145" rx="9" ry="4" transform="rotate(-12 111 145)" className={PETAL} />
      <Glass />
    </>
  ),
  retrying: (
    <>
      <Water d="M51.9 108H92.1L88 146H56Z" />
      <Flower />
      <Glass />
      <g transform="translate(40 58)">
        <Drop className="motion-safe:animate-drop-fall" />
      </g>
      <g transform="translate(102 46) scale(.8)">
        <Drop className="motion-safe:animate-drop-fall motion-safe:[animation-delay:.6s]" />
      </g>
    </>
  ),
};

export function Illustration({ name }: { readonly name: keyof typeof DRAWINGS }) {
  return (
    <svg viewBox="0 0 144 168" aria-hidden="true" focusable="false" data-illustration={name} className="size-full">
      <Shadow />
      {DRAWINGS[name]}
    </svg>
  );
}
