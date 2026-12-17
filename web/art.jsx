import { Gift } from 'lucide-react';

export function Ribbon() {
  return <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" width="42">
    <path d="M31 28C-9 31 7-6 23 13l9 14m1 1C73 31 57-6 41 13L32 27" stroke="#ff735d" strokeWidth="6"/>
    <path d="M32 28C28 43 18 53 5 50l7-7-3-7q10 5 23-8M32 28q4 25 23 30l-2-10 8-4Q44 42 32 28" fill="#ff735d"/>
    <circle cx="32" cy="28" r="6" fill="#ffab80"/>
  </svg>;
}

export function Parcel({ color = '#e54e37', ribbon = '#ffc865', pattern = true }) {
  return <>
    <path d="M12 29h40v29H12z" fill={color}/>
    {pattern && <path d="M15 44l9-9m-9 21 11-11m11 1 12-12M38 57l11-11" stroke="#fff" opacity=".42" strokeWidth="3"/>}
    <path d="M12 29h40v8H12z" fill="#131d15" opacity=".15"/>
    <rect x="8" y="22" width="48" height="11" rx="2" fill={color}/>
    <path d="M32 22C7 21 17 0 27 13l5 9C56 16 46 0 37 13Z" fill="none" stroke={ribbon} strokeWidth="4"/>
    <path d="M27 22h10v36H27z" fill={ribbon}/>
  </>;
}

export function Stack() {
  return <svg className="stack" viewBox="0 0 188 85" aria-hidden="true">
    <g fill="#88afa0"><path d="M6 75Q63 65 54 17Q21 27 6 75M123 72Q129 17 162 20q-2 33-39 52"/>
      <path d="M104 72Q141 37 184 47q-14 23-80 25" fill="#377963"/></g>
    <path d="M6 75l40-45m82 38 27-40m-22 39 39-16" fill="none" stroke="#faf9f4" strokeWidth="2"/>
    <g transform="translate(57 -4) scale(1.42) rotate(6 32 32)"><Parcel/></g>
    <g transform="translate(18 23) rotate(-10 32 32)"><Parcel color="#edac42" ribbon="#fff1c8" pattern={false}/></g>
    <g transform="translate(110 35) scale(.81) rotate(-7 32 32)"><Parcel color="#52958c" ribbon="#b2dfca"/></g>
    <path d="M21 11q1 9 9 10-9 1-9 10-1-9-10-10 9-1 10-10M132 1q1 9 9 10-9 1-9 10-1-9-10-10 9-1 10-10" fill="#e4a633"/>
    <circle cx="172" cy="38" r="4" fill="#e44e39"/><circle cx="163" cy="42" r="4" fill="#c7392e"/>
  </svg>;
}

const art = {
  Telescope: <>
    <path d="M32 31 18 59m14-28 15 28M32 31v26" stroke="#925633" strokeWidth="4" strokeLinecap="round"/>
    <circle cx="32" cy="32" r="6" fill="#1d3b53"/>
    <g transform="rotate(-25 32 25)">
      <rect x="3" y="22" width="20" height="8" rx="2" fill="#1d3b53"/>
      <rect x="12" y="18" width="30" height="16" rx="2" fill="#ef9932"/>
      <rect x="25" y="15" width="31" height="22" rx="2" fill="#ffbf4c"/>
      <path d="M31 15v22M50 15v22" stroke="#fff2bc" strokeWidth="4"/>
      <rect x="54" y="12" width="7" height="28" rx="2" fill="#253955"/>
    </g>
  </>,
  'Instant camera': <>
    <rect x="12" y="10" width="40" height="44" rx="8" fill="#4d9e97"/>
    <rect x="6" y="16" width="52" height="37" rx="7" fill="#8dcfc0"/>
    <path d="M6 36h52v12a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" fill="#3f8179"/>
    <circle cx="32" cy="34" r="14" fill="#f9f0d6"/><circle cx="32" cy="34" r="10" fill="#243b42"/>
    <circle cx="35" cy="31" r="4" fill="#70989c"/><circle cx="14" cy="25" r="4" fill="#df543f"/>
    <rect x="43" y="21" width="10" height="6" rx="1" fill="#fff6cc"/>
  </>,
  'Paint set': <>
    <g transform="rotate(-15 32 32)">
      <rect x="5" y="13" width="42" height="45" rx="7" fill="#608ba8"/>
      <rect x="5" y="10" width="42" height="45" rx="7" fill="#c5dfed"/>
      {['#df4e33','#feb835','#4e9c74','#359abb','#8e6997','#e07883'].map((fill,i) =>
        <circle key={fill} cx={17+(i%2)*18} cy={19+Math.floor(i/2)*13.5} r="6" fill={fill}/>)}
    </g>
    <path d="m36 59 15-37" stroke="#e69225" strokeWidth="5" strokeLinecap="round"/>
    <path d="m48 29 3-9" stroke="#26404c" strokeWidth="6"/><path d="M49 21Q46 13 59 3q-1 19-5 20" fill="#934939"/>
  </>,
  Ukulele: <g transform="rotate(38 32 32)">
    <path d="M27 38V4h9v34" fill="#88472c"/><rect x="25" width="13" height="11" rx="2" fill="#a86131"/>
    <path d="M31 25q15 0 12 11-2 6 3 10 8 18-15 18T16 46q5-4 3-10-3-11 12-11" fill="#dd7d30"/>
    <path d="M31 25q13 0 10 11-2 6 3 10 8 15-13 15T18 46q5-4 3-10-3-11 10-11" fill="#f6b845"/>
    <circle cx="31" cy="40" r="7" fill="#773d27"/><path d="M29 9v45m4 0V9" stroke="#fff5ce"/><path d="M24 54h14" stroke="#783d25" strokeWidth="4"/>
  </g>,
  'Rainbow kite': <>
    <path d="M25 43Q18 64 43 55q9-3 10 7" stroke="#3f6262" fill="none" strokeWidth="2"/>
    <path d="M32 51l9 12 1-14-10 11" fill="#e94c39"/>
    <path d="M9 12 39 3 26 46Z" fill="#ffb633"/><path d="M39 3 56 28 26 46Z" fill="#469d97"/>
    <path d="M9 12 39 3l-6 17Z" fill="#ec5945"/><path d="M39 3 56 28l-23-8Z" fill="#5e9fc6"/>
    <path d="M9 12l47 16M39 3 26 46" stroke="#fff0cd" strokeWidth="2"/>
  </>,
  Headphones: <>
    <path d="M10 43V31C10 1 54 1 54 31v13" fill="none" stroke="#33446d" strokeWidth="7"/>
    <rect x="6" y="30" width="17" height="25" rx="7" fill="#699ac7"/>
    <rect x="41" y="30" width="17" height="25" rx="7" fill="#699ac7"/>
    <path d="M19 30v25m26 0V30" stroke="#253858" strokeWidth="7"/>
  </>,
  'Train set': <>
    <path d="M7 14h23v34H7zm30 3h11v22H37z" fill="#e25238"/>
    <path d="M4 11h29v7H4zm31 4h15v6H35zM7 44h50v7H7z" fill="#194c50"/>
    <path d="M12 22h13v12H12zM30 30h23v14H30z" fill="#ffc053"/>
    {[15,33,50].map(x=><circle key={x} cx={x} cy="51" r="7" fill="#334569" stroke="#eee"/>)}
  </>,
  Skateboard: <g transform="rotate(-35 32 32)">
    <rect x="1" y="18" width="62" height="22" rx="11" fill="#349687"/>
    <path d="M17 18v22m9 0V18" stroke="#ffdc8d" strokeWidth="5"/>
    <circle cx="14" cy="43" r="6" fill="#354359"/><circle cx="50" cy="43" r="6" fill="#354359"/>
  </g>,
  'Building blocks': <><path d="M5 31h26v25H5" fill="#eb6945"/><path d="M34 31h25v25H34" fill="#68a3c8"/><path d="M32 6 8 28h48" fill="#f6b438"/></>,
  'Soccer ball': <><circle cx="32" cy="32" r="26" fill="#ebe9dd"/><path d="M32 20 44 29 39 42H25l-5-13Zm0-14-9 2 9 6 9-6ZM7 25l9 4-6 14zm50 0-9 4 6 14zM15 51l10-4-1 9zm34 0-10-4 1 9z" fill="#20394b"/></>,
  Storybook: <g transform="rotate(-12 32 32)"><rect x="10" y="8" width="42" height="50" rx="4" fill="#ac4233"/><rect x="14" y="11" width="40" height="44" rx="3" fill="#e66c4f"/><path fill="#ffe392" d="M34 16 38 25 48 26 40 33 42 43 34 38 26 43 28 33 20 26 30 25Z"/></g>,
  Puzzle: <path fill="#66a088" d="M10 13h15C15-2 48-2 38 13h14v14C69 17 69 48 52 39v15H37C46 38 16 38 25 54H10V39C26 48 26 17 10 27Z"/>,
  Keyboard: <g transform="rotate(-12 32 32)"><rect x="3" y="13" width="58" height="38" rx="4" fill="#304662"/>{[9,17,25,33,41,49].map(x=><rect key={x} x={x} y="26" width="7" height="20" fill="white"/>)}<path d="M16 26v11m8 0V26m16 0v11m8 0V26" stroke="#26404c" strokeWidth="4"/></g>
};

export function Toy({ name }) {
  return Object.hasOwn(art, name) ? <svg aria-hidden="true" className="toy" viewBox="0 0 64 64">{art[name]}</svg>
    : <Gift className="toy" color="#669387"/>;
}
