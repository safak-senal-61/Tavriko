import React from 'react';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { GameArtId, GameTheme } from '../types';

/**
 * Her mini oyunun özgün, koddan üretilen kapak çizimi (ağdan görsel indirilmez).
 * Çizimler ortak bir palet mantığı kullanır ama bileşimleri birbirinden farklıdır:
 * ızgara, radar yayları, istiflenmiş bloklar ve takımyıldız.
 */
interface Props {
  art: GameArtId;
  theme: GameTheme;
  /** Soluk (yakında) görünüm: doygunluk azalır. */
  muted?: boolean;
}

const VB_W = 320;
const VB_H = 180;

function SequenceGrid({ theme }: { theme: GameTheme }) {
  const size = 34;
  const gap = 8;
  const originX = 188;
  const originY = 18;
  const lit = new Set([0, 4, 5, 8]);
  const cells = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      const on = lit.has(i);
      cells.push(
        <Rect
          key={i}
          x={originX + c * (size + gap)}
          y={originY + r * (size + gap)}
          width={size}
          height={size}
          rx={5}
          fill={on ? theme.accent : 'rgba(255,255,255,0.05)'}
          stroke={on ? theme.ink : 'rgba(255,255,255,0.12)'}
          strokeWidth={on ? 1.5 : 1}
          opacity={on ? 1 : 0.9}
        />,
      );
    }
  }
  return (
    <G>
      {/* Sıra çizgisi: yanan karelerin birbirine bağlandığı yol */}
      <Path
        d={`M ${originX + size / 2} ${originY + size / 2} L ${originX + size + gap + size / 2} ${originY + size + gap + size / 2} L ${originX + 2 * (size + gap) + size / 2} ${originY + size + gap + size / 2} L ${originX + 2 * (size + gap) + size / 2} ${originY + 2 * (size + gap) + size / 2}`}
        stroke={theme.ink}
        strokeWidth={1.5}
        strokeDasharray="3 5"
        fill="none"
        opacity={0.7}
      />
      {cells}
      <Rect x={26} y={128} width={92} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={58} height={3} fill={theme.ink} opacity={0.35} />
    </G>
  );
}

function RadarSweep({ theme }: { theme: GameTheme }) {
  const cx = 214;
  const cy = 98;
  return (
    <G>
      {[22, 46, 72, 102].map((r, i) => (
        <Circle key={r} cx={cx} cy={cy} r={r} stroke={theme.ink} strokeWidth={1} fill="none" opacity={0.5 - i * 0.08} />
      ))}
      <Line x1={cx} y1={cy} x2={cx + 96} y2={cy - 58} stroke={theme.accent} strokeWidth={2.5} />
      <Path d={`M ${cx} ${cy} L ${cx + 96} ${cy - 58} A 112 112 0 0 1 ${cx + 110} ${cy - 20} Z`} fill={theme.accent} opacity={0.18} />
      <Circle cx={cx + 62} cy={cy - 38} r={5} fill={theme.accent} />
      <Circle cx={cx - 40} cy={cy + 30} r={3.5} fill={theme.ink} opacity={0.8} />
      <Rect x={26} y={128} width={64} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={104} height={3} fill={theme.ink} opacity={0.3} />
    </G>
  );
}

function BlockStack({ theme }: { theme: GameTheme }) {
  const blocks: Array<[number, number, number, number, number]> = [
    [186, 120, 54, 30, 1],
    [244, 120, 54, 30, 0.45],
    [186, 86, 30, 30, 0.45],
    [220, 86, 78, 30, 1],
    [206, 52, 54, 30, 0.45],
    [264, 52, 34, 30, 1],
    [226, 18, 36, 30, 1],
  ];
  return (
    <G>
      {blocks.map(([x, y, w, h, a], i) => (
        <Rect key={i} x={x} y={y} width={w} height={h} rx={3} fill={a === 1 ? theme.accent : 'rgba(255,255,255,0.06)'} stroke={a === 1 ? theme.ink : 'rgba(255,255,255,0.18)'} strokeWidth={1} />
      ))}
      <Rect x={178} y={154} width={128} height={2} fill={theme.ink} opacity={0.5} />
      <Rect x={26} y={128} width={78} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={44} height={3} fill={theme.ink} opacity={0.3} />
    </G>
  );
}

function Constellation({ theme }: { theme: GameTheme }) {
  const pts: Array<[number, number]> = [[196, 40], [236, 70], [214, 116], [270, 96], [284, 40], [248, 150]];
  const edges: Array<[number, number]> = [[0, 1], [1, 2], [1, 3], [3, 4], [2, 5], [3, 5]];
  return (
    <G>
      {edges.map(([a, b], i) => (
        <Line key={i} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke={theme.ink} strokeWidth={1.2} opacity={0.55} />
      ))}
      {pts.map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={i % 2 === 0 ? 7 : 4.5} fill={i % 3 === 0 ? theme.accent : 'rgba(255,255,255,0.08)'} stroke={theme.accent} strokeWidth={1.4} />
        </G>
      ))}
      <Rect x={26} y={128} width={84} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={50} height={3} fill={theme.ink} opacity={0.3} />
    </G>
  );
}

function LogoTiles({ theme }: { theme: GameTheme }) {
  const tiles: Array<[number, number, number, boolean]> = [[186, 22, 46, true], [240, 22, 46, false], [186, 76, 46, false], [240, 76, 46, true], [213, 130, 46, false]];
  return (
    <G>
      {tiles.map(([x, y, s, hot], i) => (
        <G key={i}>
          <Rect x={x} y={y} width={s} height={s} rx={7} fill={hot ? theme.accent : 'rgba(255,255,255,0.06)'} stroke={theme.accent} strokeWidth={1.3} />
          <Circle cx={x + s / 2} cy={y + s / 2} r={s * 0.22} fill={hot ? theme.surface : 'none'} stroke={hot ? 'none' : theme.ink} strokeWidth={1.4} opacity={hot ? 0.9 : 0.5} />
        </G>
      ))}
      <Rect x={26} y={128} width={84} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={50} height={3} fill={theme.ink} opacity={0.3} />
    </G>
  );
}

function MathOps({ theme }: { theme: GameTheme }) {
  const tiles: Array<[number, number, string, boolean]> = [[188, 22, '+', true], [242, 22, '−', false], [188, 76, '×', false], [242, 76, '=', true]];
  return (
    <G>
      {tiles.map(([x, y, , hot], i) => (
        <Rect key={i} x={x} y={y} width={46} height={46} rx={7} fill={hot ? theme.accent : 'rgba(255,255,255,0.06)'} stroke={theme.accent} strokeWidth={1.3} />
      ))}
      {/* Artı */}
      <Path d="M211 33 V57 M199 45 H223" stroke={theme.surface} strokeWidth={3} strokeLinecap="round" />
      {/* Eksi */}
      <Path d="M252 45 H276" stroke={theme.ink} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      {/* Çarpı */}
      <Path d="M200 88 L224 112 M224 88 L200 112" stroke={theme.ink} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      {/* Eşittir */}
      <Path d="M252 94 H276 M252 106 H276" stroke={theme.surface} strokeWidth={3} strokeLinecap="round" />
      <Rect x={26} y={128} width={84} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={50} height={3} fill={theme.ink} opacity={0.3} />
    </G>
  );
}

function ColorRing({ theme }: { theme: GameTheme }) {
  const dots: Array<[number, number, string]> = [[236, 40, '#E5484D'], [276, 80, '#3E8BFF'], [236, 120, '#3FB950'], [196, 80, '#F2C94C']];
  return (
    <G>
      <Circle cx={236} cy={80} r={40} fill="none" stroke={theme.ink} strokeWidth={1.2} strokeDasharray="3 6" opacity={0.5} />
      {dots.map(([x, y, c], i) => <Circle key={i} cx={x} cy={y} r={13} fill={c} />)}
      <Circle cx={236} cy={80} r={9} fill="none" stroke={theme.accent} strokeWidth={2} />
      <Rect x={26} y={128} width={84} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={50} height={3} fill={theme.ink} opacity={0.3} />
    </G>
  );
}

function TargetScale({ theme }: { theme: GameTheme }) {
  return (
    <G>
      <Line x1={176} y1={120} x2={296} y2={120} stroke={theme.ink} strokeWidth={1.6} opacity={0.6} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
        <Line key={i} x1={176 + i * 15} y1={120} x2={176 + i * 15} y2={i % 4 === 0 ? 108 : 114} stroke={theme.ink} strokeWidth={1.4} opacity={0.6} />
      ))}
      <Circle cx={266} cy={64} r={34} fill="none" stroke={theme.ink} strokeWidth={1.2} opacity={0.35} />
      <Circle cx={266} cy={64} r={20} fill="none" stroke={theme.accent} strokeWidth={1.6} />
      <Circle cx={266} cy={64} r={5} fill={theme.accent} />
      <Path d="M236 92 L248 116 L224 116 Z" fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={128} width={84} height={3} fill={theme.accent} opacity={0.9} />
      <Rect x={26} y={138} width={50} height={3} fill={theme.ink} opacity={0.3} />
    </G>
  );
}

export const GameArtwork: React.FC<Props> = ({ art, theme, muted }) => {
  const id = `ga-${art}`;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" opacity={muted ? 0.62 : 1}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={theme.surface} stopOpacity={1} />
          <Stop offset="1" stopColor="#0B0E13" stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={VB_W} height={VB_H} fill={`url(#${id})`} />
      {art === 'sequence-grid' && <SequenceGrid theme={theme} />}
      {art === 'radar-sweep' && <RadarSweep theme={theme} />}
      {art === 'block-stack' && <BlockStack theme={theme} />}
      {art === 'constellation' && <Constellation theme={theme} />}
      {art === 'logo-tiles' && <LogoTiles theme={theme} />}
      {art === 'target-scale' && <TargetScale theme={theme} />}
      {art === 'math-ops' && <MathOps theme={theme} />}
      {art === 'color-ring' && <ColorRing theme={theme} />}
    </Svg>
  );
};
