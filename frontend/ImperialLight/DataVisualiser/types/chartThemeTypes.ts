// Defines the colours and font that style the market chart.

export interface ChartThemeType {
  background: string;
  text: string;
  grid: string;
  border: string;
  candleUp: string;
  candleDown: string;
  volume: string;
  /** Colour of a neutral (score 0) cell in the sentiment bands. */
  bandNeutral: string;
  fontFamily: string;
}
