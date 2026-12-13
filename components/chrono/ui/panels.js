import { coordinates, sites, question } from "../data/atlas";
export function panels(el, api) {
  function show(title, content = "", type = "") {
    el.hidden = false;
    el.className = type;
    el.innerHTML = title ? "<h2>" + title + "</h2>" + content : content;
    el.scrollTop = 0;
    api.freeze();
  }
  function button(label, fn, disabled = false) {
    const b = document.createElement("button");
    b.textContent = label;
    b.disabled = disabled;
    b.onclick = fn;
    el.append(b);
    return b;
  }
  function back() {
    button("Back", api.back);
  }
  function menu(hasSave) {
    show(
      "",
      "<small>Temporal research division</small><h1>CHRONO</h1><em>History is a place.</em>",
      "menu",
    );
    button("Continue", api.resumeSave, !hasSave);
    button("New Journey", () => {
      if (!hasSave) return api.newJourney();
      show(
        "Start a new journey?",
        "<p>This replaces your current field notebook.</p>",
      );
      button("Start new journey", api.newJourney);
      back();
    });
    button("Time Coordinates", atlas);
    button("Settings", settings);
    const a = document.createElement("a");
    a.href = "/";
    a.textContent = "Return to Website";
    el.append(a);
  }
  function atlas() {
    show(
      "Time coordinates",
      "<p>Choose a destination, then " +
        (api.touch?.() ? "push the stick forward" : "hold W") +
        " along the garage test straight to reach 90 MPH.</p>",
    );
    button("Arm coordinates · Tenochtitlan · 1500 CE", api.arm);
    const list = document.createElement("div");
    list.className = "atlas-list";
    list.innerHTML = coordinates
      .map(
        (group, i) =>
          "<div><small>Unit " +
          (i + 1) +
          "</small>" +
          group
            .map(
              ([name, year]) =>
                "<br>" +
                name +
                " · " +
                year +
                (year === 1500 ? " · ready" : " · locked"),
            )
            .join("") +
          "</div>",
      )
      .join("");
    el.append(list);
    back();
  }
  function settings() {
    show("Settings");
    const pref = api.prefs;
    const l = document.createElement("label");
    l.textContent = "Graphics quality";
    const s = document.createElement("select");
    ["Low", "Medium", "High", "Ultra"].forEach((v, i) =>
      s.add(new Option(v, String(i))),
    );
    s.value = String(pref.quality);
    s.onchange = () => api.quality(+s.value);
    l.append(s);
    el.append(l);
    const check = document.createElement("label");
    check.textContent = "Reduced flash and camera shake";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = pref.reduced;
    cb.onchange = () => {
      pref.reduced = cb.checked;
      api.persistPrefs();
    };
    check.append(cb);
    el.append(check);
    for (const key of Object.keys(api.sound.level)) {
      const label = document.createElement("label");
      label.textContent = key;
      const v = document.createElement("input");
      v.type = "range";
      v.min = "0";
      v.max = "1";
      v.step = ".02";
      v.value = api.sound.level[key];
      v.oninput = () => {
        api.sound.level[key] = +v.value;
        api.persistPrefs();
      };
      label.append(v);
      el.append(label);
    }
    back();
  }
  function journal() {
    const s = api.state();
    show(
      "The city on the lake",
      "<small>Field notebook · " +
        s.evidence.length +
        " / 5 records</small><p>" +
        question +
        "</p>",
      "journal",
    );
    if (s.world === "city") {
      el.insertAdjacentHTML(
        "beforeend",
        "<small>Journey log</small><p>1986 · Proving ground → 1500 CE · Mexica Empire</p>",
      );
      button("Open field map", map);
    }
    for (const site of sites) {
      const item = document.createElement("div");
      item.className = "folio";
      item.innerHTML = s.evidence.includes(site.id)
        ? "<b>" +
          site.object +
          "</b> · " +
          site.name +
          ", " +
          site.role +
          "<p>" +
          site.evidence +
          "</p>"
        : site.place + " · unexamined";
      el.append(item);
    }
    const field = (label, value, max, change) => {
      const l = document.createElement("label");
      l.textContent = label;
      const t = document.createElement("textarea");
      t.value = value;
      t.maxLength = max;
      t.oninput = () => {
        change(t.value);
        api.save();
      };
      l.append(t);
      el.append(l);
      return t;
    };
    field("Personal notes", s.notes, 6000, (v) => (s.notes = v));
    if (s.returned) {
      el.insertAdjacentHTML(
        "beforeend",
        "<h3>" +
          (s.complete ? "Completed investigation" : "Write your argument") +
          "</h3>",
      );
      ["Answer", "Cite evidence", "Explain"].forEach((n, i) =>
        field(n, s.ace[i], 2000, (v) => (s.ace[i] = v)),
      );
      button("File response", () => {
        if (s.ace.every((v) => v.trim())) {
          s.complete = true;
          api.save();
          api.close();
          api.notify("Investigation complete");
        } else api.notify("Fill in all three parts of your response.");
      });
    }
    if (s.evidence.includes("canal"))
      el.insertAdjacentHTML(
        "beforeend",
        '<h3>Reading across time · 1520</h3><blockquote>“There are four avenues or entrances to the city, all of which are formed by artificial causeways”</blockquote><p>Cortés described the city to Charles V while seeking royal support. Compare his emphasis on entrances with the canoe operator’s view of moving goods.</p><a target="_blank" rel="noreferrer" href="https://sourcebooks.web.fordham.edu/mod/1520cortes.asp">Second letter to Charles V · translated excerpt ↗</a>',
      );
    el.insertAdjacentHTML(
      "beforeend",
      '<small>Research notes</small><p>Landscape compressed for exploration. Characters and dialogue are fictional reconstructions.</p><a target="_blank" rel="noreferrer" href="https://lugares.inah.gob.mx/es/node/4236">Museum record · Museo del Templo Mayor ↗</a>',
    );
    back();
  }
  function talk(site) {
    show(
      site.name,
      "<small>" +
        site.role +
        " · " +
        site.place +
        "</small><p>" +
        site.object +
        "</p>",
    );
    button(site.ask, () => {
      show(site.name, "<p>" + site.reply + "</p>");
      button("Record evidence", () => {
        api.discover(site);
        api.close();
      });
      back();
    });
    button("What should I look for?", () => {
      show(site.place, "<p>" + site.evidence + "</p>");
      const line = el.querySelector("p");
      fetch("/api/chrono/dialogue", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: site.id }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.reply && line.isConnected) line.textContent = data.reply;
        })
        .catch(() => {});
      button("Continue conversation", () => talk(site));
    });
    back();
  }
  function map() {
    show("Lake basin", "<small>Field sketch · north up</small>", "journal");
    const c = document.createElement("canvas");
    c.width = c.height = 400;
    c.className = "sheet-map";
    el.append(c);
    api.drawMap(c, true);
    back();
  }
  function pause() {
    show("Paused");
    button("Resume", api.close);
    button("Field notebook", journal);
    button("Map", map);
    button("Time coordinates", atlas);
    button("Settings", settings);
    button("Save and return to garage menu", api.quit);
  }
  return { menu, pause, settings, talk, journal, map, atlas, show, button };
}
