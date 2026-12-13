// Shows the layout the user picked (Desk, Studio or Report) around the current page.
import type { ComponentType } from "react";
import { NavLink, Outlet } from "react-router-dom";
import type { LayoutNameType } from "../../types/layoutTypes.ts";
import { getVisiblePages } from "../pages/pageRegistry.ts";
import { LayoutSwitcher, useLayoutChoice } from "./layoutChoice.tsx";
import "./mainLayout.css";

/** Three candle bars: the app's mark, drawn once and tinted by the layout accent. */
function BrandMark({ size }: { size: number }) {
  return (
    <svg className="layBrandMark" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M6 4v16M12 7v13M18 3v12" />
      </g>
      <g fill="currentColor">
        <rect x="3.5" y="8" width="5" height="7" rx="1" />
        <rect x="9.5" y="11" width="5" height="6" rx="1" />
        <rect x="15.5" y="5" width="5" height="6" rx="1" />
      </g>
    </svg>
  );
}

/** An octagon with a plain bar inside, drawn for this app. */
function ImperiumMark({ size }: { size: number }) {
  return (
    <svg className="layBrandMark" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 2h8l6 6v8l-6 6H8l-6-6V8Z" />
      <path d="M12 6v12M9 6h6M9 18h6" strokeLinecap="round" />
    </svg>
  );
}

function Menu({ className, linkClassName }: { className: string; linkClassName: string }) {
  return (
    <nav className={className}>
      {getVisiblePages().map((page) => (
        <NavLink key={page.path} to={page.path} className={linkClassName}>
          {page.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Dark and dense: a thin top bar, and a page that fills the screen. */
function DeskLayout() {
  return (
    <>
      <header className="deskBar">
        <span className="layBrand">
          <BrandMark size={20} />
          <span className="deskBrand">Inquisitor</span>
        </span>
        <Menu className="deskNav" linkClassName="deskNavLink" />
        <LayoutSwitcher />
      </header>
      <main className="deskMain">
        <Outlet />
      </main>
    </>
  );
}

/** Light: a white header with the menu, and a soft grey workspace. */
function StudioLayout() {
  return (
    <>
      <header className="studioHeader">
        <span className="layBrand">
          <BrandMark size={26} />
          <span className="studioBrand">Inquisitor</span>
        </span>
        <Menu className="studioNav" linkClassName="studioNavLink" />
        <LayoutSwitcher />
      </header>
      <main className="studioMain">
        <Outlet />
      </main>
    </>
  );
}

/** Quiet, for reading: a centred masthead and a narrow page column. */
function ReportLayout() {
  return (
    <>
      <header className="reportMasthead">
        <div className="reportSwitcher">
          <LayoutSwitcher />
        </div>
        <span className="layBrand reportBrand">
          <BrandMark size={28} />
          Inquisitor
        </span>
        <Menu className="reportNav" linkClassName="reportNavLink" />
      </header>
      <main className="reportMain">
        <Outlet />
      </main>
    </>
  );
}

/** Gothic and gilded: a centred masthead with a double rule, and a wide page. */
function ImperiumLayout() {
  return (
    <>
      <header className="imperiumHeader">
        <div className="imperiumSwitcher">
          <LayoutSwitcher />
        </div>
        <span className="layBrand imperiumBrand">
          <ImperiumMark size={34} />
          Inquisitor
        </span>
        <Menu className="imperiumNav" linkClassName="imperiumNavLink" />
      </header>
      <main className="imperiumMain">
        <Outlet />
      </main>
    </>
  );
}

/** Add a layout here when a name is added to LayoutNameType and to layoutNames.ts. */
const LAYOUT_COMPONENTS: Record<LayoutNameType, ComponentType> = {
  desk: DeskLayout,
  studio: StudioLayout,
  report: ReportLayout,
  imperium: ImperiumLayout,
};

export default function MainLayout() {
  const { layout } = useLayoutChoice();
  const Layout = LAYOUT_COMPONENTS[layout.name];
  return (
    <div className="mainLayout" data-layout={layout.name}>
      <Layout />
    </div>
  );
}
