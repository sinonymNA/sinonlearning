"use client";
import { useEffect } from "react";
import { look, writeDown } from "../../lib/outloud/hear";
import { begin, useOutLoud } from "../../lib/outloud/store";
import Begin from "./Begin";
import Chapter, { Listen } from "./Chapter";
import Desk from "./Desk";
import Door from "./Door";
import Scene, { Notes } from "./Scene";
import Settings, { Questions } from "./Settings";
import { Setup, Walk } from "./Walk";
import { useView } from "./nav";

export default function App() {
  const { ready, book, error } = useOutLoud(), v = useView();
  useEffect(() => { void begin().then(look).then(writeDown); }, []);
  const c = book?.chapters.find((x) => x.id === v.id), s = book?.scenes.find((x) => x.id === v.id);
  const page = !ready ? <div style={{ visibility: "hidden" }}><Door has={false} /></div> : v.at === "begin" ? <Begin /> : !book || v.at === "door" ? <Door has={!!book} /> : v.at === "setup" ? <Setup key={v.kind} book={book} kind={v.kind ?? "scene"} /> : v.at === "walk" ? <Walk /> : v.at === "scene" && s ? <Scene key={s.id} book={book} scene={s} /> : v.at === "chapter" && c ? <Chapter key={c.id} book={book} chapter={c} /> : v.at === "listen" && c ? <Listen key={c.id} chapter={c} /> : v.at === "questions" ? <Questions book={book} /> : v.at === "notes" ? <Notes book={book} /> : v.at === "settings" ? <Settings book={book} /> : <Desk book={book} />;
  return <>{error && <p className="ol-alarm" role="alert">{error}</p>}{page}</>;
}
