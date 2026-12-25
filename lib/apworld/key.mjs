// The bank in two parts: `open` is what anyone may print, and `key` is every answer, reason, rubric and sample.
// `order` says, for each question, in which order its four answers stand (0 is the right one). It is made by chance and kept secret, so the open part does not say which answer is right.
export function split(units, order) {
  const key = { mcq: {}, saq: {}, leq: {}, dbq: {} }, only = (x, names) => Object.fromEntries(names.filter((n) => x[n] !== undefined).map((n) => [n, x[n]]));
  const open = units.map((u) => ({
    unit: u.unit,
    sets: u.sets.map((s) => ({ ...s, questions: s.questions.map((q) => { const all = [q.right, ...q.wrong], at = order[q.id]; if (at?.length !== 4) throw new Error(`${q.id} has no order`); key.mcq[q.id] = { right: at.indexOf(0), why: at.map((i) => all[i].why) }; return { ...only(q, ["id", "topic", "skill", "stem"]), choices: at.map((i) => all[i].text) }; }) })),
    saq: u.saq.map((x) => { key.saq[x.id] = { earns: x.parts.map((p) => p.earns), full: x.full, weak: x.weak }; return { ...only(x, ["id", "topics", "about", "source"]), parts: x.parts.map((p) => only(p, ["letter", "ask"])) }; }),
    leq: u.leq.map((x) => { const { id, topics, reason, ask, ...rest } = x; key.leq[id] = rest; return { id, topics, reason, ask }; }),
    dbq: u.dbq.map((x) => { const { id, topics, reason, short, ask, docs, ...rest } = x; key.dbq[id] = { ...rest, docs: docs.map((d) => only(d, ["use", "who"])) }; return { id, topics, reason, short, ask, docs: docs.map(({ use, who, ...d }) => (void use, void who, d)) }; }),
  }));
  return { open, key };
}
// Both parts together again, for whoever has the teacher words.
export const join = (open, key) => open.map((u) => ({
  ...u, sets: u.sets.map((s) => ({ ...s, questions: s.questions.map((q) => ({ ...q, ...key.mcq[q.id] })) })), saq: u.saq.map((x) => { const { earns, ...rest } = key.saq[x.id]; return { ...x, ...rest, parts: x.parts.map((p, i) => ({ ...p, earns: earns[i] })) }; }),
  leq: u.leq.map((x) => ({ ...x, ...key.leq[x.id] })), dbq: u.dbq.map((x) => { const { docs, ...rest } = key.dbq[x.id]; return { ...x, ...rest, docs: x.docs.map((d, i) => ({ ...d, ...docs[i] })) }; }),
}));
