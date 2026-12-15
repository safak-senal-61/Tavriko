import React from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { GameArtId, GameTheme } from '../types';

/**
 * Her mini oyunun özgün, koddan üretilen kapak çizimi (ağdan görsel indirilmez).
 *
 * Tasarım dili: koyu, derin zemin + oyunun vurgu renginde yumuşak bir ışık +
 * oyunun mekaniğini anlatan tek bir güçlü sahne. Sahneler kartın hem küçük
 * hem büyük hâlinde okunacak kadar sade, yakından bakınca katmanlıdır.
 */
interface Props {
  art: GameArtId;
  theme: GameTheme;
  /** Soluk (yakında) görünüm: doygunluk azalır. */
  muted?: boolean;
}

const VB_W = 320;
const VB_H = 180;

interface SceneProps {
  theme: GameTheme;
  ids: ArtIds;
}

interface ArtIds {
  bg: string;
  glow: string;
  accent: string;
  ink: string;
  vignette: string;
}

/** Ortak atmosfer: degrade zemin, vurgu ışığı, ince nokta dokusu ve vinyet. */
function Backdrop({ art, theme, ids }: { art: string } & SceneProps) {
  return (
    <G>
      <Rect x={0} y={0} width={VB_W} height={VB_H} fill={`url(#${ids.bg})`} />
      <Rect x={0} y={0} width={VB_W} height={VB_H} fill={`url(#${ids.glow})`} />
      {/* Nokta dokusu: çok düşük opaklıkta derinlik verir. */}
      {Array.from({ length: 7 }).map((_, row) =>
        Array.from({ length: 11 }).map((__, col) => (
          <Circle
            key={`${art}-d-${row}-${col}`}
            cx={18 + col * 28}
            cy={16 + row * 24}
            r={1.1}
            fill="#FFFFFF"
            opacity={0.055}
          />
        )),
      )}
      <Rect x={0} y={VB_H - 46} width={VB_W} height={46} fill={`url(#${ids.vignette})`} />
    </G>
  );
}

/** Sol alt köşedeki imza çizgileri; tüm kapaklarda ortak ritim. */
function Signature({ theme }: { theme: GameTheme }) {
  return (
    <G opacity={0.9}>
      <Rect x={24} y={146} width={44} height={3} rx={1.5} fill={theme.accent} />
      <Rect x={72} y={146} width={20} height={3} rx={1.5} fill={theme.ink} opacity={0.4} />
      <Circle cx={102} cy={147.5} r={2.4} fill={theme.accent} opacity={0.7} />
    </G>
  );
}

function SequenceGrid({ theme, ids }: SceneProps) {
  const size = 25;
  const gap = 7;
  const originX = 176;
  const originY = 22;
  const lit = new Set([0, 5, 6, 9, 13, 14]);
  const order = [0, 5, 6, 9, 13, 14];
  const cellCenter = (i: number) => ({
    x: originX + (i % 4) * (size + gap) + size / 2,
    y: originY + Math.floor(i / 4) * (size + gap) + size / 2,
  });
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const i = r * 4 + c;
      const on = lit.has(i);
      cells.push(
        <Rect
          key={i}
          x={originX + c * (size + gap)}
          y={originY + r * (size + gap)}
          width={size}
          height={size}
          rx={6}
          fill={on ? `url(#${ids.accent})` : 'rgba(255,255,255,0.045)'}
          stroke={on ? theme.ink : 'rgba(255,255,255,0.14)'}
          strokeWidth={on ? 1.2 : 0.8}
        />,
      );
    }
  }
  const path = order
    .map((i, idx) => {
      const { x, y } = cellCenter(i);
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
  return (
    <G>
      {/* Yanan karelerin arkasındaki ışık */}
      <Circle cx={230} cy={86} r={62} fill={`url(#${ids.glow})`} opacity={0.85} />
      <Path d={path} stroke={theme.ink} strokeWidth={1.4} strokeDasharray="3 5" fill="none" opacity={0.55} />
      {cells}
      {/* Son dokunuş: sıradaki kare */}
      <Circle cx={cellCenter(14).x} cy={cellCenter(14).y} r={size * 0.62} stroke={theme.ink} strokeWidth={1} fill="none" opacity={0.35} />
      <Signature theme={theme} />
    </G>
  );
}

function LogoTiles({ theme, ids }: SceneProps) {
  const cards: Array<[number, number, number, number]> = [
    [176, 30, -9, 0.55],
    [208, 20, 4, 0.9],
    [242, 54, -4, 1],
  ];
  return (
    <G>
      <Circle cx={240} cy={70} r={72} fill={`url(#${ids.glow})`} />
      {cards.map(([x, y, rot, opacity], i) => (
        <G key={i} transform={`rotate(${rot} ${x + 38} ${y + 30})`} opacity={opacity}>
          <Rect x={x} y={y} width={76} height={60} rx={12} fill="#121821" stroke={i === 2 ? theme.accent : 'rgba(255,255,255,0.16)'} strokeWidth={i === 2 ? 1.6 : 1} />
          {/* Soyut marka işaretleri (gerçek logolar değil) */}
          {i === 0 ? <Circle cx={x + 38} cy={y + 30} r={13} stroke={theme.ink} strokeWidth={2} fill="none" /> : null}
          {i === 1 ? (
            <Path d={`M ${x + 26} ${y + 42} L ${x + 38} ${y + 18} L ${x + 50} ${y + 42} Z`} fill="none" stroke={theme.ink} strokeWidth={2} strokeLinejoin="round" />
          ) : null}
          {i === 2 ? (
            <G>
              <Rect x={x + 24} y={y + 18} width={28} height={24} rx={6} fill={theme.accent} />
              <Circle cx={x + 38} cy={y + 30} r={4} fill={theme.surface} />
            </G>
          ) : null}
        </G>
      ))}
      {/* Işıltılar */}
      <Path d="M150 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" fill={theme.accent} opacity={0.85} />
      <Path d="M292 118 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" fill={theme.ink} opacity={0.65} />
      <Circle cx={168} cy={104} r={2} fill={theme.accent} opacity={0.6} />
      <Signature theme={theme} />
    </G>
  );
}

function TargetScale({ theme, ids }: SceneProps) {
  const cx = 236;
  const cy = 72;
  return (
    <G>
      <Circle cx={cx} cy={cy} r={70} fill={`url(#${ids.glow})`} />
      {[48, 34, 20].map((r, i) => (
        <Circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke={i === 2 ? theme.accent : theme.ink} strokeWidth={i === 2 ? 2.2 : 1} opacity={i === 2 ? 1 : 0.35 + i * 0.06} />
      ))}
      <Circle cx={cx} cy={cy} r={48} fill={theme.accent} opacity={0.06} />
      <Line x1={cx - 60} y1={cy} x2={cx + 60} y2={cy} stroke={theme.ink} strokeWidth={0.9} opacity={0.3} />
      <Line x1={cx} y1={cy - 60} x2={cx} y2={cy + 60} stroke={theme.ink} strokeWidth={0.9} opacity={0.3} />
      {/* İğne: hedefe yaklaşan tahmin */}
      <Line x1={cx} y1={cy} x2={cx + 26} y2={cy - 34} stroke={theme.accent} strokeWidth={2.6} strokeLinecap="round" />
      <Circle cx={cx + 26} cy={cy - 34} r={5} fill={theme.accent} stroke={theme.surface} strokeWidth={1.4} />
      <Circle cx={cx} cy={cy} r={3.4} fill={theme.ink} />
      {/* Alt ölçek */}
      {Array.from({ length: 11 }).map((_, i) => (
        <Line
          key={i}
          x1={192 + i * 11}
          y1={140}
          x2={192 + i * 11}
          y2={i % 5 === 0 ? 132 : 136}
          stroke={theme.ink}
          strokeWidth={1.2}
          opacity={0.45}
        />
      ))}
      <Signature theme={theme} />
    </G>
  );
}

function MathOps({ theme, ids }: SceneProps) {
  const chips: Array<[number, number, string, number]> = [
    [178, 28, '+', -8],
    [232, 18, '−', 5],
    [196, 84, '×', 4],
    [250, 74, '=', -6],
  ];
  const glyph = (kind: string, x: number, y: number, hot: boolean) => {
    const color = hot ? theme.surface : theme.ink;
    if (kind === '+') return <Path d={`M ${x + 23} ${y + 12} V ${y + 34} M ${x + 12} ${y + 23} H ${x + 34}`} stroke={color} strokeWidth={3} strokeLinecap="round" />;
    if (kind === '−') return <Path d={`M ${x + 12} ${y + 23} H ${x + 34}`} stroke={color} strokeWidth={3} strokeLinecap="round" />;
    if (kind === '×') return <Path d={`M ${x + 14} ${y + 14} L ${x + 32} ${y + 32} M ${x + 32} ${y + 14} L ${x + 14} ${y + 32}`} stroke={color} strokeWidth={3} strokeLinecap="round" />;
    return <Path d={`M ${x + 12} ${y + 18} H ${x + 34} M ${x + 12} ${y + 28} H ${x + 34}`} stroke={color} strokeWidth={3} strokeLinecap="round" />;
  };
  return (
    <G>
      <Circle cx={232} cy={66} r={74} fill={`url(#${ids.glow})`} />
      <Ellipse cx={232} cy={70} rx={78} ry={40} fill="none" stroke={theme.ink} strokeWidth={0.9} strokeDasharray="4 7" opacity={0.3} transform="rotate(-12 232 70)" />
      {chips.map(([x, y, kind, rot], i) => {
        const hot = kind === '+' || kind === '=';
        return (
          <G key={kind} transform={`rotate(${rot} ${x + 23} ${y + 23})`}>
            <Rect x={x} y={y} width={46} height={46} rx={11} fill={hot ? theme.accent : 'rgba(255,255,255,0.055)'} stroke={hot ? theme.ink : 'rgba(255,255,255,0.16)'} strokeWidth={hot ? 1.2 : 0.9} />
            {glyph(kind, x, y, hot)}
            {i === 1 ? <Circle cx={x + 46} cy={y} r={2.6} fill={theme.accent} /> : null}
          </G>
        );
      })}
      <Circle cx={182} cy={128} r={2.2} fill={theme.accent} opacity={0.7} />
      <Circle cx={286} cy={40} r={1.8} fill={theme.ink} opacity={0.5} />
      <Signature theme={theme} />
    </G>
  );
}

function ColorRing({ theme, ids }: SceneProps) {
  const cx = 236;
  const cy = 74;
  const r = 44;
  const colors = ['#E5484D', '#F2A93B', '#3FB950', '#3E8BFF', '#8E5BFF', '#E85BB0'];
  const circumference = 2 * Math.PI * r;
  const segment = circumference / colors.length;
  return (
    <G>
      <Circle cx={cx} cy={cy} r={74} fill={`url(#${ids.glow})`} />
      <Circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={16} />
      {colors.map((color, i) => (
        <Circle
          key={color}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={15}
          strokeDasharray={`${segment - 5} ${circumference - segment + 5}`}
          strokeDashoffset={-i * segment}
          transform={`rotate(-90 ${cx} ${cy})`}
          opacity={0.92}
        />
      ))}
      <Circle cx={cx} cy={cy} r={24} fill={theme.surface} stroke="rgba(255,255,255,0.14)" strokeWidth={1} />
      <Circle cx={cx} cy={cy} r={9} fill="none" stroke={theme.accent} strokeWidth={2.4} />
      {/* Seçili renk kartı */}
      <G transform="rotate(-8 178 120)">
        <Rect x={150} y={104} width={56} height={40} rx={9} fill="#121821" stroke="rgba(255,255,255,0.18)" strokeWidth={1} />
        <Circle cx={168} cy={124} r={8} fill="#E5484D" />
        <Path d="M181 124 l4 4 8 -9" stroke={theme.accent} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </G>
      <Signature theme={theme} />
    </G>
  );
}

function Constellation({ theme, ids }: SceneProps) {
  const pts: Array<[number, number]> = [[182, 44], [218, 28], [246, 62], [212, 96], [268, 96], [286, 48], [252, 134]];
  const edges: Array<[number, number]> = [[0, 1], [1, 2], [1, 3], [3, 4], [2, 5], [3, 6], [4, 6]];
  return (
    <G>
      <Circle cx={232} cy={78} r={76} fill={`url(#${ids.glow})`} />
      {edges.map(([a, b], i) => (
        <Line key={i} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke={theme.ink} strokeWidth={1} opacity={0.4} />
      ))}
      {pts.map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={i % 3 === 0 ? 10 : 6} fill={theme.accent} opacity={0.12} />
          <Circle cx={x} cy={y} r={i % 3 === 0 ? 4.4 : 2.8} fill={i % 3 === 0 ? theme.accent : theme.ink} opacity={i % 3 === 0 ? 1 : 0.8} />
        </G>
      ))}
      <Path d="M158 96 l2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4 Z" fill={theme.accent} opacity={0.7} />
      <Signature theme={theme} />
    </G>
  );
}

function RadarSweep({ theme, ids }: SceneProps) {
  const cx = 224;
  const cy = 90;
  return (
    <G>
      <Circle cx={cx} cy={cy} r={80} fill={`url(#${ids.glow})`} />
      {[24, 46, 70, 96].map((radius, i) => (
        <Circle key={radius} cx={cx} cy={cy} r={radius} stroke={theme.ink} strokeWidth={0.9} fill="none" opacity={0.4 - i * 0.06} />
      ))}
      <Path d={`M ${cx} ${cy} L ${cx + 84} ${cy - 52} A 99 99 0 0 1 ${cx + 96} ${cy - 14} Z`} fill={theme.accent} opacity={0.16} />
      <Line x1={cx} y1={cy} x2={cx + 84} y2={cy - 52} stroke={theme.accent} strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx={cx + 54} cy={cy - 33} r={4.4} fill={theme.accent} stroke={theme.surface} strokeWidth={1.2} />
      <Circle cx={cx - 34} cy={cy + 26} r={2.8} fill={theme.ink} opacity={0.75} />
      <Circle cx={cx} cy={cy} r={3} fill={theme.ink} />
      <Signature theme={theme} />
    </G>
  );
}

function BlockStack({ theme, ids }: SceneProps) {
  const blocks: Array<[number, number, number, number, boolean]> = [
    [186, 118, 54, 28, true],
    [244, 118, 54, 28, false],
    [186, 86, 30, 28, false],
    [220, 86, 78, 28, true],
    [206, 54, 54, 28, false],
    [264, 54, 34, 28, true],
    [226, 22, 36, 28, true],
  ];
  return (
    <G>
      <Circle cx={236} cy={78} r={70} fill={`url(#${ids.glow})`} />
      {blocks.map(([x, y, w, h, hot], i) => (
        <Rect
          key={i}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={6}
          fill={hot ? `url(#${ids.accent})` : 'rgba(255,255,255,0.05)'}
          stroke={hot ? theme.ink : 'rgba(255,255,255,0.15)'}
          strokeWidth={hot ? 1.1 : 0.8}
        />
      ))}
      <Rect x={178} y={150} width={126} height={2} rx={1} fill={theme.ink} opacity={0.35} />
      <Signature theme={theme} />
    </G>
  );
}

export const GameArtwork: React.FC<Props> = ({ art, theme, muted }) => {
  const id = `ga-${art}`;
  const ids: ArtIds = {
    bg: `${id}-bg`,
    glow: `${id}-glow`,
    accent: `${id}-accent`,
    ink: `${id}-ink`,
    vignette: `${id}-vig`,
  };
  const sceneProps: SceneProps = { theme, ids };
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" opacity={muted ? 0.62 : 1}>
      <Defs>
        <LinearGradient id={ids.bg} x1="0" y1="0" x2="0.75" y2="1">
          <Stop offset="0" stopColor={theme.surface} stopOpacity={1} />
          <Stop offset="0.65" stopColor={theme.surface} stopOpacity={0.72} />
          <Stop offset="1" stopColor="#080B10" stopOpacity={1} />
        </LinearGradient>
        <RadialGradient id={ids.glow} cx="0.7" cy="0.42" r="0.62">
          <Stop offset="0" stopColor={theme.accent} stopOpacity={0.34} />
          <Stop offset="0.55" stopColor={theme.accent} stopOpacity={0.12} />
          <Stop offset="1" stopColor={theme.accent} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={ids.accent} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={theme.accent} stopOpacity={1} />
          <Stop offset="1" stopColor={theme.ink} stopOpacity={0.55} />
        </LinearGradient>
        <LinearGradient id={ids.vignette} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#080B10" stopOpacity={0} />
          <Stop offset="1" stopColor="#080B10" stopOpacity={0.75} />
        </LinearGradient>
      </Defs>
      <Backdrop art={art} {...sceneProps} />
      {art === 'sequence-grid' && <SequenceGrid {...sceneProps} />}
      {art === 'radar-sweep' && <RadarSweep {...sceneProps} />}
      {art === 'block-stack' && <BlockStack {...sceneProps} />}
      {art === 'constellation' && <Constellation {...sceneProps} />}
      {art === 'logo-tiles' && <LogoTiles {...sceneProps} />}
      {art === 'target-scale' && <TargetScale {...sceneProps} />}
      {art === 'math-ops' && <MathOps {...sceneProps} />}
      {art === 'color-ring' && <ColorRing {...sceneProps} />}
    </Svg>
  );
};
