export const NATIVE_QUIZ_TABLET_FRAME_WIDTH = 620;

const unit = (value: number) => Math.max(0, Math.min(1, value));

export function getQuizArenaLayout(contentWidth: number, height: number, playerCount: number) {
  const dense = playerCount >= 5;
  const compactHeader = contentWidth < 400;
  const tightHeader = contentWidth < 325;
  const mobileCards = contentWidth < 480;
  const wideAnswers = contentWidth >= 560;
  const widthGrowth = unit((contentWidth - 400) / 500);
  const uiGrowth = widthGrowth * unit((height - 560) / 240);
  const denseScale = dense
    ? Math.max(0.65, Math.min(1, 0.92 - 0.04 * (playerCount - 5) + 0.15 * uiGrowth, (height - 100) / 760))
    : 1;

  return {
    dense,
    denseScale,
    wideAnswers,
    compactHeader,
    tightHeader,
    mobileCards,
    categoryExtraRightPadding: mobileCards ? (tightHeader ? 8 : 14) : 0,
    uiGrowth,
    denseFrameMaxWidth: dense && wideAnswers
      ? Math.round(640 + 210 * unit((contentWidth - 560) / 420))
      : undefined,
    categoryArtSize: compactHeader
      ? (tightHeader ? 16 : 19)
      : Math.round((dense ? 22 : 30) + (dense ? 11 : 6) * widthGrowth),
    categoryMaxWidth: compactHeader ? 192 : Math.round(220 + 84 * widthGrowth),
    categoryFontSize: compactHeader ? 12 : Math.round(13 + 2 * widthGrowth),
    subCategoryFontSize: compactHeader ? 10 : Math.round(10 + 2 * widthGrowth),
    categoryMinHeight: compactHeader ? 32 : dense ? Math.round(34 + 8 * widthGrowth) : 40,
    categoryHorizontalPadding: compactHeader ? (tightHeader ? 5 : 6) : Math.round(8 + 4 * widthGrowth),
  };
}

/**
 * Soru metni için okunabilir, kırpmasız yazı ölçüsü seçer.
 *
 * Android'de `numberOfLines` + `adjustsFontSizeToFit` birleşimi, metin en küçük
 * ölçekte bile sığmadığında sonu "..." ile kesiyordu. Burada metin uzunluğuna,
 * kullanılabilir genişliğe ve yüksekliğe göre yazı boyutu kademeli küçültülür;
 * alt sınırın altına inilmez. Sığmayan çok uzun metinler bileşende kaydırılabilir
 * alanda gösterilir, böylece hiçbir zaman metin kaybolmaz.
 */
export function fitQuestionFontSize(
  text: string,
  availableWidth: number,
  availableHeight: number,
  baseSize: number,
  minSize = 14
): { fontSize: number; lineHeight: number } {
  const length = Math.max(0, String(text || '').trim().length);
  const width = Math.max(120, availableWidth);
  const height = Math.max(40, availableHeight);
  const floor = Math.max(10, Math.min(minSize, baseSize));
  let size = Math.max(floor, baseSize);
  while (size > floor) {
    // Ortalama karakter genişliği ~0.55em kabul edilir; Türkçe metinler için
    // güvenli tarafta kalan bir tahmindir.
    const charsPerLine = Math.max(8, Math.floor(width / (size * 0.55)));
    const lines = Math.max(1, Math.ceil(length / charsPerLine));
    const neededHeight = lines * Math.ceil(size * 1.3);
    if (neededHeight <= height) break;
    size -= 1;
  }
  return { fontSize: size, lineHeight: Math.ceil(size * 1.3) };
}
