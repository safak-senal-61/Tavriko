import React from 'react';
import { Image } from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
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

/**
 * Oyuncuya gösterilen oyun kartı görselleri. Kaynak: tasarım referansındaki
 * beş kart; her biri ayrı ayrı kırpılıp kart kapağı için yeniden boyutlandırıldı.
 * Görsel yoksa aşağıdaki SVG sahneleri yedek olarak kullanılır.
 */
const CARD_ART_IMAGES: Partial<Record<GameArtId, ImageSourcePropType>> = {
  'sequence-grid': require('../../../bundled/game-cards/sequence-memory.jpg'),
  'logo-tiles': require('../../../bundled/game-cards/logo-quiz.jpg'),
  'target-scale': require('../../../bundled/game-cards/closest-guess.jpg'),
  'math-ops': require('../../../bundled/game-cards/quick-math-poster.jpg'),
  'color-ring': require('../../../bundled/game-cards/color-clash-poster.jpg'),
};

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
  const size = 27;
  const gap = 7;
  const originX = 176;
  const originY = 22;
  // Referanstaki gibi 1-2-3 sırasıyla yanan üç kare: oyunun mekaniğini
  // tek bakışta anlatan sahne.
  const litOrder = [0, 5, 10];
  const lit = new Set(litOrder);
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const i = r * 4 + c;
      const on = lit.has(i);
      const x = originX + c * (size + gap);
      const y = originY + r * (size + gap);
      cells.push(
        <G key={i}>
          <Rect
            x={x}
            y={y}
            width={size}
            height={size}
            rx={7}
            fill={on ? `url(#${ids.accent})` : 'rgba(255,255,255,0.045)'}
            stroke={on ? theme.ink : 'rgba(255,255,255,0.14)'}
            strokeWidth={on ? 1.2 : 0.8}
          />
          {on ? (
            <SvgText
              x={x + size / 2}
              y={y + size / 2 + 4.5}
              textAnchor="middle"
              fontSize={12}
              fontWeight="800"
              fill={theme.onAccent}
            >
              {String(litOrder.indexOf(i) + 1)}
            </SvgText>
          ) : null}
        </G>,
      );
    }
  }
  return (
    <G>
      <Circle cx={238} cy={86} r={68} fill={`url(#${ids.glow})`} opacity={0.9} />
      {cells}
      <Signature theme={theme} />
    </G>
  );
}
function LogoTiles({ theme, ids }: SceneProps) {
  // Beyaz logo kartı + dört cevap seçeneği: "Görsel / Logo Bil" kartının
  // referanstaki kurgusu. Gerçek marka işaretleri kullanılmaz.
  const options: Array<[number, number, string, boolean]> = [
    [172, 108, 'A', false],
    [240, 108, 'B', true],
    [172, 132, 'C', false],
    [240, 132, 'D', false],
  ];
  return (
    <G>
      <Circle cx={238} cy={64} r={74} fill={`url(#${ids.glow})`} />
      <Rect x={190} y={22} width={100} height={76} rx={16} fill="#F7FAFF" stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
      <Circle cx={232} cy={56} r={17} fill="none" stroke="#101826" strokeWidth={3.2} />
      <Circle cx={232} cy={56} r={5.5} fill={theme.accent} />
      <Path d="M250 40 l9 -6" stroke="#101826" strokeWidth={3} strokeLinecap="round" />
      <Circle cx={262} cy={32} r={4.2} fill={theme.accent} />
      {options.map(([x, y, letter, active]) => (
        <G key={letter}>
          <Rect
            x={x}
            y={y}
            width={64}
            height={19}
            rx={9.5}
            fill={active ? theme.accent : 'rgba(255,255,255,0.055)'}
            stroke={active ? theme.accent : 'rgba(255,255,255,0.14)'}
            strokeWidth={1}
          />
          <SvgText
            x={x + 12}
            y={y + 13.5}
            textAnchor="middle"
            fontSize={9}
            fontWeight="800"
            fill={active ? theme.onAccent : theme.ink}
          >
            {letter}
          </SvgText>
          <Rect x={x + 22} y={y + 7.5} width={32} height={4} rx={2} fill={active ? theme.onAccent : theme.ink} opacity={active ? 0.55 : 0.28} />
        </G>
      ))}
      <Signature theme={theme} />
    </G>
  );
}
function TargetScale({ theme, ids }: SceneProps) {
  const cx = 238;
  const cy = 72;
  // Hedef sayı + yakınlık sıralaması: "En Yakın Tahmin" kartının özeti.
  const rows: Array<[number, number, number]> = [
    [116, 184, 0.9],
    [132, 168, 0.55],
    [148, 152, 0.32],
  ];
  return (
    <G>
      <Circle cx={cx} cy={cy} r={70} fill={`url(#${ids.glow})`} />
      <SvgText x={cx} y={26} textAnchor="middle" fontSize={8} fontWeight="700" letterSpacing={2} fill={theme.ink} opacity={0.62}>
        HEDEF SAYI
      </SvgText>
      {[46, 34, 22].map((r, i) => (
        <Circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke={i === 2 ? theme.accent : theme.ink} strokeWidth={i === 2 ? 2 : 1} opacity={i === 2 ? 1 : 0.28 + i * 0.06} />
      ))}
      <SvgText x={cx} y={cy + 15} textAnchor="middle" fontSize={40} fontWeight="800" fill={theme.ink}>
        37
      </SvgText>
      {rows.map(([y, barWidth, opacity], i) => (
        <G key={y} opacity={opacity + 0.1}>
          <Circle cx={180} cy={y} r={2.4} fill={i === 0 ? theme.accent : theme.ink} />
          <Rect x={190} y={y - 3.5} width={barWidth * 0.42} height={7} rx={3.5} fill="rgba(255,255,255,0.12)" />
          <Rect x={268} y={y - 3.5} width={36 - i * 4} height={7} rx={3.5} fill={i === 0 ? theme.accent : 'rgba(255,255,255,0.16)'} />
        </G>
      ))}
      <Signature theme={theme} />
    </G>
  );
}
function MathOps({ theme, ids }: SceneProps) {
  // Referanstaki gibi işlem ve doğrulanmış sonuç: "Hızlı Hesap" kartı.
  return (
    <G>
      <Circle cx={236} cy={78} r={76} fill={`url(#${ids.glow})`} />
      <SvgText x={236} y={62} textAnchor="middle" fontSize={23} fontWeight="800" fill={theme.ink}>
        18 + 27
      </SvgText>
      <SvgText x={236} y={88} textAnchor="middle" fontSize={17} fontWeight="700" fill={theme.ink} opacity={0.55}>
        = ?
      </SvgText>
      <Rect x={204} y={102} width={64} height={32} rx={16} fill={`url(#${ids.accent})`} stroke={theme.ink} strokeWidth={0.8} />
      <SvgText x={224} y={124} textAnchor="middle" fontSize={18} fontWeight="800" fill={theme.onAccent}>
        45
      </SvgText>
      <Path d="M242 118 l4 5 8 -10" stroke={theme.onAccent} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Signature theme={theme} />
    </G>
  );
}
function ColorRing({ theme, ids }: SceneProps) {
  // Stroop etkisi: "YEŞİL" kelimesi mavi yazılı, altında dört renk seçeneği.
  const colors = ['#E5484D', '#3E8BFF', '#3FB950', '#F2C94C'];
  return (
    <G>
      <Circle cx={232} cy={66} r={74} fill={`url(#${ids.glow})`} />
      <Rect x={164} y={24} width={136} height={66} rx={13} fill="#F7FAFF" stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
      <SvgText x={232} y={67} textAnchor="middle" fontSize={29} fontWeight="800" fill="#2F6BFF">
        YEŞİL
      </SvgText>
      {colors.map((c, i) => {
        const x = 184 + i * 36;
        const selected = i === 2;
        return (
          <G key={c}>
            <Circle cx={x} cy={126} r={14} fill={c} />
            {selected ? <Circle cx={x} cy={126} r={14} fill="none" stroke="#FFFFFF" strokeWidth={2.4} /> : null}
          </G>
        );
      })}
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

/** Kart görseli olan oyunlar yatay poster düzeninde gösterilir. */
export function hasGameCardImage(art: GameArtId): boolean {
  return Boolean(CARD_ART_IMAGES[art]);
}

export const GameArtwork: React.FC<Props> = ({ art, theme, muted }) => {
  const cardImage = CARD_ART_IMAGES[art];
  if (cardImage) {
    return (
      <Image
        source={cardImage}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
        style={{ width: '100%', height: '100%', opacity: muted ? 0.62 : 1 }}
      />
    );
  }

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
