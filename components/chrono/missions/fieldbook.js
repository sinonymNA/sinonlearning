export const fresh = () => ({
  version: 1,
  world: "garage",
  armed: false,
  evidence: [],
  notes: "",
  ace: ["", "", ""],
  complete: false,
  returned: false,
  at: 0,
});
export async function openBook() {
  let remote = {};
  try {
    const r = await fetch("/api/chrono/save", { cache: "no-store" });
    if (r.ok) remote = await r.json();
  } catch {}
  const key = "chrono:v1:" + (remote.owner || "guest");
  let local;
  try {
    local = JSON.parse(localStorage.getItem(key));
  } catch {}
  const valid = (s) =>
    s?.version === 1 &&
    Array.isArray(s.evidence) &&
    Array.isArray(s.ace) &&
    s.ace.length === 3 &&
    ["garage", "city"].includes(s.world);
  const saved = [local, remote.save]
    .filter(valid)
    .sort((a, b) => b.at - a.at)[0];
  let timer;
  return {
    saved,
    write(s) {
      s.at = Date.now();
      const json = JSON.stringify(s);
      try {
        localStorage.setItem(key, json);
      } catch {}
      if (remote.owner) {
        clearTimeout(timer);
        timer = setTimeout(
          () =>
            fetch("/api/chrono/save", {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                owner: remote.owner,
                save: JSON.parse(json),
              }),
              keepalive: true,
            }).catch(() => {}),
          300,
        );
      }
    },
  };
}
