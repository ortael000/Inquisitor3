// Draws candles, daily volume and three sentiment colour bands (1d, 3d, 14d) in panes that share one time axis.
import {
  CandlestickSeries,
  createChart,
  HistogramSeries,
  ColorType,
  LineStyle,
  type HistogramData,
  type WhitespaceData,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { ChartSeriesType, ValuePointType } from "../types/chartSeriesTypes.ts";
import type { ChartThemeType } from "../types/chartThemeTypes.ts";
import "./marketChart.css";

interface Props {
  series: ChartSeriesType;
  theme: ChartThemeType;
}

interface SeriesRefsType {
  candles: ISeriesApi<"Candlestick">;
  dailyVolume: ISeriesApi<"Histogram">;
  bands: ISeriesApi<"Histogram">[];
}

type BandKeyType = "sentiment1d" | "sentiment3d" | "sentiment14d";

/** One band per window, top to bottom. */
const BANDS: { key: BandKeyType; label: string }[] = [
  { key: "sentiment1d", label: "Sentiment 1d" },
  { key: "sentiment3d", label: "Sentiment 3d" },
  { key: "sentiment14d", label: "Sentiment 14d" },
];

/** Colour of each score: bright red, red-orange, grey, light green, bright green. The grey follows the chart theme. */
function scoreColors(theme: ChartThemeType): Record<string, string> {
  return { "-2": "#e03131", "-1": "#f4864a", "0": theme.bandNeutral, "1": "#a9e34b", "2": "#12b348" };
}

const LEGEND = [
  { score: -2, label: "Very pessimistic" },
  { score: -1, label: "Pessimistic" },
  { score: 0, label: "Neutral" },
  { score: 1, label: "Optimistic" },
  { score: 2, label: "Very optimistic" },
];

const BAND_RANGE = { priceRange: { minValue: 0, maxValue: 1 } };

/** A band cell is a full-height bar in the colour of the score. A point without a score stays empty. */
function toBandData(points: ValuePointType[], colors: Record<string, string>): (HistogramData<UTCTimestamp> | WhitespaceData<UTCTimestamp>)[] {
  return points.map((point) =>
    point.value === undefined ? { time: point.time } : { time: point.time, value: 1, color: colors[String(point.value)] },
  );
}

/** The chart options and series colours that depend on the theme. */
function applyTheme(chart: IChartApi, refs: SeriesRefsType, theme: ChartThemeType): void {
  chart.applyOptions({
    layout: {
      background: { type: ColorType.Solid, color: theme.background },
      textColor: theme.text,
      fontFamily: theme.fontFamily,
      panes: { separatorColor: theme.border },
    },
    grid: { vertLines: { visible: false }, horzLines: { color: theme.grid } },
    timeScale: { borderColor: theme.border },
    rightPriceScale: { borderColor: theme.border },
    crosshair: {
      vertLine: { color: theme.text, style: LineStyle.Dashed, labelBackgroundColor: theme.text },
      horzLine: { color: theme.text, style: LineStyle.Dashed, labelBackgroundColor: theme.text },
    },
  });
  refs.candles.applyOptions({
    upColor: theme.candleUp,
    downColor: theme.candleDown,
    borderUpColor: theme.candleUp,
    borderDownColor: theme.candleDown,
    wickUpColor: theme.candleUp,
    wickDownColor: theme.candleDown,
  });
  refs.dailyVolume.applyOptions({ color: theme.volume });
}

export default function MarketChart({ series, theme }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<SeriesRefsType | null>(null);
  const themeRef = useRef<ChartThemeType>(theme);
  themeRef.current = theme;
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const placeLabelsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (containerRef.current === null) return;
    const chart = createChart(containerRef.current, {
      autoSize: true,
      timeScale: { timeVisible: true, secondsVisible: false },
    });
    const candles = chart.addSeries(CandlestickSeries, {}, 0);
    const dailyVolume = chart.addSeries(
      HistogramSeries,
      { color: "#8a94a6", priceFormat: { type: "volume" }, title: "Daily volume" },
      1,
    );
    const bands = BANDS.map((band, index) =>
      chart.addSeries(
        HistogramSeries,
        {
          autoscaleInfoProvider: () => BAND_RANGE,
          priceLineVisible: false,
          lastValueVisible: false,
        },
        2 + index,
      ),
    );
    seriesRef.current = { candles, dailyVolume, bands };
    applyTheme(chart, seriesRef.current, themeRef.current);
    const panes = chart.panes();
    panes[0].setStretchFactor(6);
    panes[1].setStretchFactor(2);
    BANDS.forEach((_, index) => {
      panes[2 + index].setStretchFactor(1);
      chart.priceScale("right", 2 + index).applyOptions({ textColor: "rgba(0, 0, 0, 0)", ticksVisible: false });
    });
    const placeLabels = (): void => {
      let top = 0;
      chart.panes().forEach((pane, index) => {
        const label = labelRefs.current[index - 2];
        if (label) label.style.top = `${top + 3}px`;
        top += pane.getHeight() + 1;
      });
    };
    const observer = new ResizeObserver(() => requestAnimationFrame(placeLabels));
    observer.observe(containerRef.current);
    placeLabelsRef.current = placeLabels;
    chartRef.current = chart;
    return () => {
      observer.disconnect();
      placeLabelsRef.current = null;
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (chartRef.current !== null && seriesRef.current !== null) applyTheme(chartRef.current, seriesRef.current, theme);
  }, [theme]);

  useEffect(() => {
    const refs = seriesRef.current;
    if (refs === null || chartRef.current === null) return;
    refs.candles.setData(series.candles);
    refs.dailyVolume.setData(series.dailyVolume);
    const colors = scoreColors(theme);
    BANDS.forEach((band, index) => refs.bands[index].setData(toBandData(series[band.key], colors)));
    chartRef.current.timeScale().fitContent();
    requestAnimationFrame(() => placeLabelsRef.current?.());
  }, [series, theme]);

  return (
    <div>
      <div className="marketChartFrame">
        <div ref={containerRef} className="marketChart" />
        {BANDS.map((band, index) => (
          <div
            key={band.key}
            ref={(element) => {
              labelRefs.current[index] = element;
            }}
            className="marketChartBandLabel"
          >
            {band.label}
          </div>
        ))}
      </div>
      <div className="marketChartLegend" aria-label="Sentiment colours">
        {LEGEND.map((item) => (
          <span key={item.score} className="marketChartLegendItem">
            <span className="marketChartSwatch" style={{ background: scoreColors(theme)[String(item.score)] }} />
            {item.label} ({item.score > 0 ? `+${item.score}` : item.score})
          </span>
        ))}
        <span className="marketChartLegendItem">
          <span className="marketChartSwatch marketChartSwatchEmpty" />
          No score
        </span>
      </div>
    </div>
  );
}
