// Page where the user picks dates, a sector and a company, then sees that company's market chart.
import { Button } from "@mantine/core";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { buildDefaultDays } from "../../../CallData/helpers/buildDateRange.ts";
import useCompanies from "../../../CallData/queries/useCompanies.ts";
import useCompanyMarketSentimentDataRows from "../../../CallData/queries/useCompanyMarketSentimentDataRows.ts";
import useSectors from "../../../CallData/queries/useSectors.ts";
import toChartSeries from "../../../DataVisualiser/helpers/toChartSeries.ts";
import MarketChart from "../../../DataVisualiser/marketChart/marketChart.tsx";
import type { ExplorerFiltersType } from "../../../types/explorerTypes.ts";
import { useLayoutChoice } from "../../layouts/layoutChoice.tsx";
import ExplorerFilterBar from "./smallComponent/explorerFilterBar.tsx";
import "./explorerPage.css";

/** Adds a full stop to an error message that has none. */
function endSentence(message: string): string {
  return message.replace(/[.\s]*$/, ".");
}

interface ExplorerFiltersContextType {
  filters: ExplorerFiltersType;
  setFilters: (filters: ExplorerFiltersType) => void;
}

const ExplorerFiltersContext = createContext<ExplorerFiltersContextType | null>(null);

/** Keeps the picks above the layouts, so switching layout (which rebuilds the page) does not reset them. They last while the tab is open. */
export function ExplorerFiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<ExplorerFiltersType>(() => ({
    days: buildDefaultDays(new Date()),
    sector: null,
    companyId: null,
  }));
  const value = useMemo(() => ({ filters, setFilters }), [filters]);
  return <ExplorerFiltersContext.Provider value={value}>{children}</ExplorerFiltersContext.Provider>;
}

function useExplorerFilters(): ExplorerFiltersContextType {
  const value = useContext(ExplorerFiltersContext);
  if (value === null) throw new Error("useExplorerFilters must be used inside ExplorerFiltersProvider");
  return value;
}

type StateKindType = "pick" | "empty" | "error";

/** One simple line icon per state, drawn in the same stroke. */
function StateIcon({ kind }: { kind: StateKindType }) {
  const paths: Record<StateKindType, ReactNode> = {
    pick: <path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-7" />,
    empty: <path d="M4 7h16M4 7v12h16V7M4 7l2-3h12l2 3M9 13h6" />,
    error: <path d="M12 8v5M12 16.5v.01M10.3 4.2 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />,
  };
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[kind]}
    </svg>
  );
}

interface StateBlockProps {
  kind: StateKindType;
  title: string;
  text: string;
  action?: ReactNode;
}

/** The empty, no-rows and error messages of the page share this block. */
function StateBlock({ kind, title, text, action }: StateBlockProps) {
  return (
    <div className={kind === "error" ? "explorerState explorerStateError" : "explorerState"} role={kind === "error" ? "alert" : "status"}>
      <span className="explorerStateIcon">
        <StateIcon kind={kind} />
      </span>
      <h2 className="explorerStateTitle">{title}</h2>
      <p className="explorerStateText">{text}</p>
      {action}
    </div>
  );
}

export default function MainExplorerPage() {
  const { layout } = useLayoutChoice();
  const { filters, setFilters } = useExplorerFilters();
  const sectorsQuery = useSectors();
  const companiesQuery = useCompanies();
  const rowsQuery = useCompanyMarketSentimentDataRows(filters.companyId, filters.days);
  const series = useMemo(() => (rowsQuery.data === undefined ? null : toChartSeries(rowsQuery.data)), [rowsQuery.data]);
  const company = companiesQuery.data?.find((item) => item.companyId === filters.companyId);

  const listError = sectorsQuery.error ?? companiesQuery.error;
  return (
    <div className="explorerPage">
      <section className="explorerPageFilters">
        <ExplorerFilterBar
          filters={filters}
          sectors={sectorsQuery.data ?? []}
          companies={companiesQuery.data ?? []}
          onChange={setFilters}
        />
      </section>
      <section className="explorerPageMain">
        {company !== undefined && (
          <header className="explorerPageTitle">
            <h1>{company.name}</h1>
            <p>
              <span>{company.ticker}</span>
              <span>{company.exchange}</span>
              <span>{company.sector}</span>
              <span>
                {filters.days.startDate} to {filters.days.endDate}
              </span>
            </p>
          </header>
        )}
        {listError !== null && (
          <StateBlock
            kind="error"
            title="Could not load the lists"
            text={`${endSentence(listError.message)} Check that the server is running, then try again.`}
            action={
              <Button
                size={layout.controlSize}
                variant="light"
                onClick={() => {
                  void sectorsQuery.refetch();
                  void companiesQuery.refetch();
                }}
              >
                Try again
              </Button>
            }
          />
        )}
        {rowsQuery.error !== null && (
          <StateBlock
            kind="error"
            title="Could not load the rows"
            text={`${endSentence(rowsQuery.error.message)} Check that the server is running, then try again.`}
            action={
              <Button size={layout.controlSize} variant="light" onClick={() => void rowsQuery.refetch()}>
                Try again
              </Button>
            }
          />
        )}
        {filters.companyId === null && listError === null && (
          <StateBlock
            kind="pick"
            title="Pick a company to see its chart"
            text="Choose a sector, then a company. You will see hourly candles, daily volume, the 7-day sentiment and the daily news sentiment."
          />
        )}
        {rowsQuery.isFetching && series === null && <div className="explorerSkeleton" role="status" aria-label="Loading the chart" />}
        {series !== null && series.candles.length === 0 && !rowsQuery.isFetching && (
          <StateBlock kind="empty" title="No data for these dates" text="This company has no rows in the chosen days. Try a wider date range, or another company." />
        )}
        {series !== null && series.candles.length > 0 && (
          <figure className="explorerPageFigure">
            <MarketChart series={series} theme={layout.chartTheme} />
            <figcaption className="explorerPageCaption">
              Hourly candles, daily volume, and the 7-day and daily news sentiment scores.
            </figcaption>
          </figure>
        )}
      </section>
    </div>
  );
}
