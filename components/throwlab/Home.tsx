"use client";
import { memo, useEffect, useRef } from "react";

export type Go = (page: "home" | "time" | "film" | "walk" | "throws" | "path") => void;

/** The front door. Drawn once: stage.js moves the numbers and the objects, so React must leave it alone after that. */
function Home({ go }: { go: Go }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let put = () => {}, gone = false; const el = root.current!;
    import("./stage.js").then((m) => { if (!gone) put = m.stage(el); }).catch(() => el.classList.add("flat"));
    return () => { gone = true; put(); };
  }, []);
  return (
    <div ref={root}>
      <header className="bar up"><strong>Throw Lab</strong><button type="button" onClick={() => go("throws")}>Your throws</button></header>
      <section className="hero">
        <div className="up">
          <h1>Find your next fifty feet</h1>
          <p className="lead" style={{ marginInline: "auto" }}>Give it a film of a throw and the distance. It finds the disc and lays out the steps to your goal.</p>
          <div className="doors"><button type="button" onClick={() => go("film")}>Measure a film</button><button type="button" className="second" onClick={() => go("time")}>Time a throw</button></div>
        </div>
        <div className="slot disc" data-o="disc" data-r="62,0,-16" role="img" aria-label="A coral discus with a steel rim. Swipe it sideways to spin it." />
        <div className="slot watch" data-o="watch" data-r="8,26,-12" />
        <div className="slot tape" data-o="tape" data-r="10,-32,14" />
        <div className="slot phone" data-o="phone" data-r="4,30,6" />
        <div className="slot cone" data-o="cone" data-r="16,20,-14" />
      </section>

      <section className="throw">
        <div className="top up">
          <h2>Eight more miles an hour<br />is fifty more feet</h2>
          <div className="read">
            <div className="far"><b id="far">120 ft</b><span id="gain">where you are today</span></div>
            <div><b id="air">2.7 s</b>in the air</div>
            <div><b id="top">32 ft</b>at its highest</div>
          </div>
        </div>
        <div className="field" id="field" data-o="disc">
          <svg id="arcbox" viewBox="0 -60 210 60" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path id="arc" fill="none" stroke="#ff5229" strokeWidth="1.4" strokeLinecap="round" /></svg>
          <div className="flag up" id="today" style={{ position: "absolute" }}><span>Today</span></div>
          <div className="flag goal up" id="goal" style={{ position: "absolute" }}><span>Goal</span></div>
        </div>
        <div className="turf">
          <div className="ticks up" id="ticks" />
          <div className="dials up">
            <div><label htmlFor="mph">Speed out of the hand <output id="mphOut" htmlFor="mph">41.5 mph</output></label><input id="mph" type="range" min="34" max="52" step="0.5" defaultValue="41.5" /></div>
            <div><label htmlFor="wind">Wind <output id="windOut" htmlFor="wind">calm</output></label><input id="wind" type="range" min="-12" max="12" step="1" defaultValue="0" /></div>
            <button id="go" type="button">Throw it</button>
          </div>
        </div>
      </section>

      <section className="look">
        <h2 className="up">A phone and a tape measure are enough</h2>
        <div className="four three">
          <article><div className="slot" data-o="watch" data-r="6,-22,8" /><h3 className="up">Time it</h3><p className="up">Hold the button while the disc is in the air. Letting go a tenth of a second late hardly changes the answer.</p></article>
          <article><div className="slot" data-o="tape" data-r="8,28,-8" /><h3 className="up">Tape it</h3><p className="up">Type in the distance. No tape? Walk it off with the phone in your hand.</p><button type="button" className="plain up" onClick={() => go("walk")}>Walk it off</button></article>
          <article><div className="slot" data-o="phone" data-r="6,-24,3" /><h3 className="up">Film it</h3><p className="up">Give it the film and the distance. It finds the disc and works out the rest, and the film stays on your device.</p></article>
        </div>
      </section>

      <section className="film">
        <div className="up">
          <h2>How to film a throw worth measuring</h2>
          <ul><li>Film from behind or from the back corner, so the disc stays in the picture longer</li><li>Get the thrower, the whole circle and a second of flight in</li><li>Rest the phone on something that never moves</li><li>Leave the zoom alone</li><li>Tape the throw. The distance settles the speed, and the film gives the angle</li></ul>
          <p className="note">Distances come from a flight model for a 1.6 kg disc released at 36 degrees, checked against published throws. The discs are drawn larger than life.</p>
        </div>
        <div className="slot disc" data-o="disc" data-r="58,0,24" />
      </section>
    </div>
  );
}
export default memo(Home, () => true);
