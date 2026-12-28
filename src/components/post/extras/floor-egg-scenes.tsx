import type { CSSProperties, ReactNode } from "react";

export type SceneKind = 100 | 666 | 1000;

const at = (seconds: number, more?: CSSProperties) => ({ "--at": `${seconds}s`, ...more }) as CSSProperties;

/** 底下一摊颜色，边是起伏的，景都画在里面。 */
function Pond({ id, color, children }: { id: string; color: string; children: ReactNode }) {
  const shape = "M22 20C48 4 78 13 112 9S178 2 208 16C236 30 235 62 230 88S214 132 184 136S126 129 92 134S36 141 17 122S6 84 9 62S6 30 22 20Z";
  return (
    <svg viewBox="0 0 240 144" className="egg-scene block w-full drop-shadow-lg">
      <clipPath id={id}><path d={shape} /></clipPath>
      <path d={shape} fill={color} />
      <g clipPath={`url(#${id})`}>{children}</g>
    </svg>
  );
}

const WARM = ["#f6efe2", "#ffd98f", "#fffdf6"];

/** 吊车把最后一块砖放到楼顶，楼沉一下，旗子展开。 */
function Roof() {
  const rows = Array.from({ length: 6 }, (_, row) => row);
  return (
    <Pond id="egg-roof" color="#3d8a78">
      <ellipse cx="120" cy="150" rx="140" ry="28" fill="#2f7363" />
      <g fill="#fffdf6" opacity=".28"><ellipse cx="42" cy="44" rx="20" ry="7" /><ellipse cx="54" cy="39" rx="12" ry="7" /><ellipse cx="206" cy="66" rx="17" ry="6" /></g>
      <g className="egg-dip" style={at(1.72)}>
        {rows.map((row) => (
          <g key={row} className="egg-row" style={at(0.12 + row * 0.13)}>
            {[0, 1, 2].map((column) => <rect key={column} x={82 + column * 20 + (row % 2 ? 5 : 0)} y={118 - row * 12} width="18.5" height="10.6" rx="2.6" fill={WARM[(row + column) % 3]} />)}
          </g>
        ))}
        <g className="egg-flag" style={at(1.95)}><path d="M118 47V25" stroke="#fffdf6" strokeWidth="2.6" strokeLinecap="round" /><path d="M119 25C127 21 133 30 142 25V38C133 43 127 34 119 38Z" fill="#e4684f" /></g>
      </g>
      <g className="egg-crane" style={at(0.35)}>
        <path d="M184 140V16" stroke="#f29b2e" strokeWidth="7" /><path d="M184 140V16" stroke="#ffcf3a" strokeWidth="2.4" strokeDasharray="5 6" />
        <path d="M92 16H206" stroke="#ffcf3a" strokeWidth="5.6" strokeLinecap="round" /><path d="M184 4L110 14M184 4L205 14" stroke="#f29b2e" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="196" y="18" width="14" height="13" rx="3" fill="#2a5e52" />
      </g>
      <g className="egg-drop" style={at(0.85)}><path d="M112 -40V46" stroke="#fffdf6" strokeWidth="1.8" className="egg-cable" style={at(1.72)} /><rect x="99" y="46" width="26" height="11.6" rx="3.4" fill="#ffcf3a" /><rect x="99" y="46" width="26" height="4" rx="2" fill="#fff" opacity=".45" /></g>
      <g className="egg-spark" style={at(1.72)} stroke="#fffdf6" strokeWidth="2.6" strokeLinecap="round"><path d="M90 47L82 40" /><path d="M136 47L145 41" /><path d="M86 55H76" /><path d="M140 55H150" /></g>
      <text x="24" y="96" className="egg-count" style={at(1.85)} fill="#fffdf6" fontSize="30">100</text>
    </Pond>
  );
}

const SIX = "M7 -21C-6 -16 -12 -4 -12 6A12 12 0 1 0 0 -6C-5 -6 -9 -3 -11 1";
/** 水面上转出三个漩涡，一个接一个立起来，变成 666，再一起跳一下。 */
function Sixes() {
  return (
    <Pond id="egg-sixes" color="#2f69b2">
      <g className="egg-swell"><path d="M-40 104Q-20 92 0 104T40 104T80 104T120 104T160 104T200 104T240 104T280 104V150H-40Z" fill="#3a7ac8" /></g>
      {([[62, "#ffcf3a", 0.2], [120, "#fffdf6", 0.5], [178, "#ff9d7a", 0.8]] as const).map(([x, color, begin]) => (
        <g key={x} transform={`translate(${x} 72)`}>
          <ellipse cx="0" cy="38" rx="26" ry="7" fill="none" stroke="#8fd4ee" strokeWidth="2.6" className="egg-ring" style={at(begin)} />
          <ellipse cx="0" cy="38" rx="26" ry="7" fill="none" stroke="#8fd4ee" strokeWidth="2.6" className="egg-ring" style={at(begin + 0.28)} />
          <g className="egg-hop" style={at(begin + 1.35)}><g transform="scale(1.5)"><path d={SIX} pathLength={1} fill="none" stroke={color} strokeWidth="7.4" strokeLinecap="round" strokeLinejoin="round" className="egg-draw" style={at(begin + 0.18)} /></g></g>
          <g fill={color} className="egg-spray" style={at(begin + 0.75)}><ellipse cx="-22" cy="-30" rx="3" ry="3.4" /><ellipse cx="21" cy="-36" rx="2.4" ry="2.8" /><ellipse cx="27" cy="-20" rx="1.8" ry="2" /></g>
        </g>
      ))}
      <g className="egg-swell late"><path d="M-40 116Q-20 106 0 116T40 116T80 116T120 116T160 116T200 116T240 116T280 116V150H-40Z" fill="#22528f" /></g>
    </Pond>
  );
}

const Cloud = ({ x, y, size, color, from, begin }: { x: number; y: number; size: number; color: string; from: number; begin: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}><g className="egg-cloud" style={at(begin, { "--from": `${from}px` } as CSSProperties)} fill={color}><ellipse cx="0" cy="0" rx="30" ry="11" /><ellipse cx="-11" cy="-8" rx="13" ry="11" /><ellipse cx="9" cy="-11" rx="16" ry="14" /></g></g>
);
/** 楼一直往上长，穿过云，灯一盏一盏亮起来，最后碰到星星。 */
function Clouds() {
  const windows = Array.from({ length: 12 }, (_, index) => ({ x: 107 + (index % 2) * 15, y: 118 - Math.floor(index / 2) * 13, index }));
  return (
    <Pond id="egg-clouds" color="#3b3580">
      <ellipse cx="120" cy="160" rx="150" ry="44" fill="#5a51a8" />
      {([[40, 34, 2], [72, 22, 1.4], [28, 62, 1.3], [196, 30, 2.1], [170, 18, 1.3], [214, 58, 1.4], [56, 50, 1.1]] as const).map(([x, y, r], index) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r} fill="#fffdf6" className="egg-blink" style={at(index * 0.17)} />)}
      <Cloud x={70} y={96} size={0.9} color="#8d86cf" from={-70} begin={0.1} />
      <g className="egg-tower" style={at(0.15)}>
        <rect x="100" y="42" width="40" height="112" rx="5" fill="#8d9be0" /><path d="M106 43L120 23L134 43Z" fill="#aab6f0" stroke="#aab6f0" strokeWidth="4" strokeLinejoin="round" />
        {windows.map(({ x, y, index }) => <rect key={index} x={x} y={y} width="9" height="8" rx="2.4" fill="#ffcf3a" className="egg-lamp" style={at(0.75 + index * 0.1)} />)}
      </g>
      <Cloud x={168} y={92} size={1.05} color="#e3e6fb" from={80} begin={0.3} /><Cloud x={92} y={122} size={1.25} color="#fffdf6" from={-90} begin={0.45} /><Cloud x={186} y={130} size={1.2} color="#fffdf6" from={90} begin={0.55} />
      <g transform="translate(120 14)"><path d="M0 -9l2.700 5.900 6.500.6-4.900 4.300 1.500 6.300L0 3.800l-5.800 3.300 1.500-6.300-4.900-4.300 6.500-.6Z" fill="#ffcf3a" className="egg-star" style={at(1.95)} /></g>
    </Pond>
  );
}

export const FloorScene = ({ kind }: { kind: SceneKind }) => (kind === 100 ? <Roof /> : kind === 666 ? <Sixes /> : <Clouds />);
