// Economics and Personal Finance final-exam review: the content specification as data.
// District domains drive scoring; students see the familiar Everyday Economics unit labels. Every component skill has an id used by the
// question bank, the lessons, the plan rules and the coverage matrix.
export const ASSESSMENT = {
  title: "2026–2027 District Assessment — 1st Semester Final — Economics and Personal Finance",
  items: 38, points: 78, selectedResponse: { items: 31, points: 62 }, technologyEnhanced: { items: 7, points: 16 },
  dok: { 1: { points: 22, weight: 0.28 }, 2: { points: 46, weight: 0.59 }, 3: { points: 10, weight: 0.13 }, 4: { points: 0, weight: 0 } },
};

// district domain, exam points, rounded weight, and how many diagnostic items we spend on it
export const DOMAINS = [
  { id: "fund", name: "Fundamental Economic Concepts and Economic Systems", short: "Fundamentals", points: 12, weight: 0.15, diag: 8 },
  { id: "micro", name: "Microeconomics", short: "Microeconomics", points: 10, weight: 0.13, diag: 6 },
  { id: "macro", name: "Macroeconomics", short: "Macroeconomics", points: 12, weight: 0.15, diag: 8 },
  { id: "trade", name: "International Trade", short: "International Trade", points: 8, weight: 0.10, diag: 5 },
  { id: "earn", name: "Personal Finance — Earning and Budgeting", short: "Earning & Budgeting", points: 12, weight: 0.15, diag: 8 },
  { id: "credit", name: "Personal Finance — Investment and Credit", short: "Investment & Credit", points: 10, weight: 0.13, diag: 6 },
  { id: "protect", name: "Personal Finance — Financial Protection", short: "Financial Protection", points: 14, weight: 0.18, diag: 9 },
];

// the course's own unit labels (circular flow sits in Unit 6, taxes in Unit 5, insurance in Unit 4, trade in Unit 7; older materials may call trade Unit 5)
export const UNITS = [
  { id: "u1", name: "Unit 1 — Economic Decision-Making and Systems" },
  { id: "u2", name: "Unit 2 — Careers, Paychecks, and Budgeting" },
  { id: "u3", name: "Unit 3 — Credit, Debt, and Banking" },
  { id: "u4", name: "Unit 4 — Transportation, Housing, and Insurance" },
  { id: "u5", name: "Unit 5 — Protecting and Growing Money" },
  { id: "u6", name: "Unit 6 — Microeconomics" },
  { id: "u7", name: "Unit 7 — Macroeconomics and International Trade" },
];

export const GROUPS = [
  { id: "g1", n: 1, name: "Economic systems, goals, and government" },
  { id: "g2", n: 2, name: "Opportunity cost and marginal decisions" },
  { id: "g3", n: 3, name: "Human capital, specialization, and trade" },
  { id: "g4", n: 4, name: "College funding, workplace skills, and social media" },
  { id: "g5", n: 5, name: "Paystubs" },
  { id: "g6", n: 6, name: "Taxes" },
  { id: "g7", n: 7, name: "Business ownership and market structures" },
  { id: "g8", n: 8, name: "Supply, demand, and equilibrium" },
  { id: "g9", n: 9, name: "Price controls" },
  { id: "g10", n: 10, name: "Circular flow and economic indicators" },
  { id: "g11", n: 11, name: "Monetary policy, fiscal policy, deficits, and debt" },
  { id: "g12", n: 12, name: "International trade and Georgia" },
  { id: "g13", n: 13, name: "Insurance" },
  { id: "g14", n: 14, name: "Payment methods, borrowing, and interest" },
  { id: "g15", n: 15, name: "Credit and bankruptcy" },
  { id: "g16", n: 16, name: "Consumer agencies and laws" },
  { id: "g17", n: 17, name: "Identity theft and scams" },
];

// one lesson per tested standard. skills: [id, student-facing name, the testable component]
const S = (id, domain, unit, group, name, skills) => ({ id, code: id.replace(/^SSEC\./, ""), domain, unit, group, name, lesson: "L-" + id.replace(/^SSEC\./, "").replace(/\./g, ""), skills: skills.map(([sid, sname, desc]) => ({ id: sid, name: sname, desc, std: id })) });
export const STANDARDS = [
  // A. Fundamentals
  S("SSEC.C.17.d", "fund", "u1", "g2", "Opportunity cost", [
    ["oc-personal", "Opportunity cost in personal choices", "Name the forgone next-best alternative in a personal decision"],
    ["oc-business", "Opportunity cost in business decisions", "Name the forgone next-best alternative in a business decision"],
    ["oc-govt", "Opportunity cost in government decisions", "Name the forgone next-best alternative in a government budget or policy choice"],
    ["oc-rank", "Finding the next-best option", "Identify the next-best option from a ranking, numbers or stated priorities (not the first choice, not all options)"]]),
  S("SSEC.C.18.a", "fund", "u1", "g2", "Marginal decisions", [
    ["mb-rule", "The marginal rule", "Decide using additional benefit versus additional cost; act when marginal benefit equals or exceeds marginal cost"],
    ["mb-table", "Marginal tables", "Use a table of marginal benefits and costs to choose how many units"],
    ["mb-breakeven", "Break-even decisions", "Handle cases where marginal benefit equals marginal cost"]]),
  S("SSEC.C.19.b", "fund", "u1", "g1", "Economic systems and goals", [
    ["sys-features", "Command, market and mixed economies", "Identify who decides what, how and for whom in each system"],
    ["sys-goals", "How systems rank economic goals", "Match systems to the goals they prioritize (freedom, security, equity, growth, efficiency, price stability, full employment, sustainability)"],
    ["sys-tradeoff", "Goal trade-offs", "Evaluate a policy or scenario that trades one goal for another"]]),
  S("SSEC.C.19.c", "fund", "u1", "g1", "Government roles across systems", [
    ["gov-public", "Public goods and services", "Explain why government provides public goods and services"],
    ["gov-redist-prop", "Redistribution and property rights", "Describe income redistribution and protection of property rights"],
    ["gov-mf-reg", "Market failures, regulation and consumer protection", "Describe how government resolves market failures, regulates and protects consumers"],
    ["gov-compare", "Comparing government roles across systems", "Compare the size and type of government roles in command, market and mixed economies"]]),
  S("SSEC.C.20.a", "fund", "u1", "g3", "Human capital and living standards", [
    ["hc-edu-train", "Education and job training", "Explain how education and training raise productivity and job opportunities"],
    ["hc-health", "Healthcare", "Explain how healthcare spending raises productivity and living standards"],
    ["hc-living", "From productivity to standard of living", "Connect higher productivity to employment, income and standard of living"]]),
  S("SSEC.C.20.c", "fund", "u1", "g3", "Specialization and trade", [
    ["sp-spec", "Specialization", "Explain how specializing raises output for individuals, businesses and governments"],
    ["sp-gains", "Both sides gain from trade", "Use a concrete comparison to show both parties gain"],
    ["sp-voluntary", "Voluntary, non-fraudulent trade", "Explain why trade must be voluntary and honest for both to gain"]]),
  // B. Microeconomics
  S("SSEC.D.32.b", "micro", "u6", "g8", "Supply", [
    ["sup-shifters", "Supply shifters", "Identify technology, input costs, number of sellers, subsidies, regulations and business taxes as shifters"],
    ["sup-effects", "Effects of supply shifts", "Predict equilibrium price and quantity after a supply shift"],
    ["sup-move", "Shift versus movement", "Tell a supply shift from a movement along the supply curve"]]),
  S("SSEC.D.32.c", "micro", "u6", "g8", "Demand", [
    ["dem-shifters", "Demand shifters", "Identify income (normal and inferior goods), number of consumers, substitutes, complements, expectations and tastes as shifters"],
    ["dem-effects", "Effects of demand shifts", "Predict equilibrium price and quantity after a demand shift"],
    ["dem-move", "Shift versus movement", "Tell a demand shift from a movement along the demand curve"]]),
  S("SSEC.D.32.d", "micro", "u6", "g9", "Price controls", [
    ["pc-floor", "Price floors", "Explain that a binding price floor above equilibrium creates a surplus"],
    ["pc-ceiling", "Price ceilings", "Explain that a binding price ceiling below equilibrium creates a shortage"],
    ["pc-calc", "Shortage and surplus calculations", "Calculate a shortage or surplus from a schedule or graph"]]),
  S("SSEC.D.33.a", "micro", "u6", "g7", "Business organization", [
    ["bo-owners-decisions", "Owners and decision-making", "Compare number of owners and who makes decisions in each business form"],
    ["bo-liability", "Liability", "Compare personal liability in sole proprietorships, partnerships and corporations"],
    ["bo-tax-life", "Taxation and lifespan", "Compare taxation and how long each form lasts, with accurate qualifications"]]),
  S("SSEC.D.33.b", "micro", "u6", "g7", "Market structures", [
    ["ms-identify", "Identify the market structure", "Identify monopoly, oligopoly, monopolistic competition or pure competition from a description"],
    ["ms-barriers-price", "Barriers to entry and price control", "Compare barriers to entry and control over price"],
    ["ms-differentiation", "Product differentiation and number of sellers", "Compare product differentiation and number of sellers"]]),
  // C. Macroeconomics
  S("SSEC.E.31.a", "macro", "u6", "g10", "Circular flow", [
    ["cf-real", "Real flows", "Trace flows of goods, services and resources"],
    ["cf-money", "Money flows", "Trace spending, income, wages, rent, interest and profit"],
    ["cf-direction", "Direction and purpose of each flow", "State the direction and purpose of a labeled flow in the diagram"]]),
  S("SSEC.E.34.a", "macro", "u7", "g10", "Economic indicators", [
    ["ind-gdp", "GDP and total spending", "Add consumption, investment, government spending and net exports"],
    ["ind-realgdp", "Real GDP and growth", "Use real GDP (adjusted for prices) to measure growth"],
    ["ind-cpi", "CPI and price stability", "Use CPI to measure inflation"],
    ["ind-unemp-rate", "Unemployment rate and full employment", "Compute and interpret the unemployment rate"]]),
  S("SSEC.E.34.b", "macro", "u7", "g10", "Types of unemployment", [
    ["un-seasonal-frictional", "Seasonal and frictional unemployment", "Identify seasonal and frictional unemployment from a scenario"],
    ["un-structural-cyclical", "Structural and cyclical unemployment", "Identify structural and cyclical unemployment from a scenario"]]),
  S("SSEC.E.35.c", "macro", "u7", "g11", "Monetary policy", [
    ["fed-target", "The federal funds rate target", "Explain what the Federal Reserve targets and why"],
    ["fed-tools", "Federal Reserve tools", "Identify accurate Fed tools and how they work"],
    ["fed-transmission", "From the Fed to the economy", "Connect the federal funds rate to other interest rates, borrowing and spending"]]),
  S("SSEC.E.36.a", "macro", "u7", "g11", "Fiscal policy", [
    ["fp-effects", "Effects of taxing and spending", "Explain how taxes and spending affect prices, jobs and growth"],
    ["fp-select", "Choosing and justifying a policy", "Select and justify a fiscal policy for given economic conditions"]]),
  S("SSEC.E.36.b", "macro", "u7", "g11", "Deficits and debt", [
    ["db-annual-vs-debt", "Deficit and surplus versus debt", "Distinguish an annual budget balance from outstanding debt"],
    ["db-calc", "How deficits add to the debt", "Calculate how deficits and surpluses change the national debt"]]),
  // D. International trade
  S("SSEC.F.37.a", "trade", "u7", "g12", "Comparative advantage", [
    ["ca-oc", "Opportunity cost from data", "Calculate opportunity cost from a table"],
    ["ca-identify", "Identify comparative advantage", "Compare opportunity costs to find comparative advantage"],
    ["ca-gains", "Specialization and gains from trade", "Determine specialization and explain gains from trade"]]),
  S("SSEC.F.37.b", "trade", "u7", "g12", "Trade barriers", [
    ["tb-define", "Tariffs and quotas", "Describe tariffs and quotas"],
    ["tb-winners", "Winners and losers", "Identify who gains and who loses from barriers"],
    ["tb-evidence", "Evidence from tables", "Draw evidence-based conclusions about barriers from a table or scenario"]]),
  S("SSEC.F.37.c", "trade", "u7", "g12", "Georgia's international economy", [
    ["ga-ports", "Georgia's ports", "Describe the Port of Savannah, the Port of Brunswick and Georgia's inland ports"],
    ["ga-mnc", "Multinational corporations in Georgia", "Explain what multinationals do in Georgia's economy"],
    ["ga-impact", "Trade's impact on Georgia", "Analyze maps, charts and data about trade's effect on jobs and income in Georgia"]]),
  // E. Earning and budgeting
  S("SSEC.G.21.b", "earn", "u2", "g4", "Paying for life after high school", [
    ["fu-classify", "Earned, awarded or borrowed", "Classify funding as money earned, awarded or borrowed"],
    ["fu-hope-aid", "Scholarships, HOPE, grants and work-study", "Describe the main aid sources and their conditions"],
    ["fu-costbenefit", "Costs and benefits of funding choices", "Compare options using information from sources, including loan costs"]]),
  S("SSEC.G.22.c", "earn", "u2", "g5", "Paystubs", [
    ["ps-terms", "Gross pay and net pay", "Define gross pay, net pay and pay periods"],
    ["ps-taxes", "Income taxes and FICA", "Identify federal and state income tax and FICA (Social Security and Medicare)"],
    ["ps-deductions", "Elective deductions", "Distinguish required taxes from elective deductions"],
    ["ps-netpay", "Net-pay calculations", "Calculate net pay from a sample paystub"]]),
  S("SSEC.G.25.a", "earn", "u5", "g6", "Types of taxes", [
    ["tx-income-sales-property", "Income, sales and property taxes", "Distinguish what each tax is charged on"],
    ["tx-capgains-estate", "Capital gains and estate taxes", "Distinguish capital gains and estate taxes"]]),
  S("SSEC.G.25.b", "earn", "u5", "g6", "Tax structures", [
    ["tx-structure", "Progressive, regressive and proportional", "Classify a tax by how the rate changes with income"],
    ["tx-effective", "Effective tax rates", "Compare taxes as a percentage of income"]]),
  S("SSEC.G.28.a", "earn", "u2", "g4", "Workplace skills", [
    ["wk-identify", "Identify workplace skills", "Identify work ethic, punctuality, time management, teamwork and communication"],
    ["wk-decisions", "Workplace decisions", "Choose the best response in a realistic workplace situation"]]),
  S("SSEC.G.28.b", "earn", "u2", "g4", "Social media footprint", [
    ["sm-career", "Social media and careers", "Explain how posts affect hiring and career opportunities"],
    ["sm-finance", "Social media and money", "Explain how a digital footprint affects finances and security"]]),
  // F. Investment and credit
  S("SSEC.H.23.c", "credit", "u3", "g14", "Payment methods", [
    ["pm-how", "How each method works", "Compare how cash, debit, credit and prepaid cards work"],
    ["pm-costs", "Costs and benefits", "Compare acceptability, fees and protections"],
    ["pm-apps", "Mobile payment apps", "Identify the funding source behind a mobile payment"]]),
  S("SSEC.H.24.a", "credit", "u3", "g14", "Borrowing offers", [
    ["ln-total", "Total repayment", "Calculate total repayment and finance charges"],
    ["ln-lenders", "Comparing lenders", "Compare banks, credit unions, payday and title-pawn offers using the actual terms"],
    ["ln-collateral", "Collateral risk", "Explain collateral and what a borrower can lose"]]),
  S("SSEC.H.24.d", "credit", "u3", "g14", "Interest", [
    ["in-simple", "Simple interest", "Calculate simple interest"],
    ["in-compound", "Compound interest", "Calculate and compare compound interest"],
    ["in-rate-type", "Fixed and variable rates", "Distinguish fixed from variable rates in a practical scenario"]]),
  S("SSEC.H.26.b", "credit", "u3", "g15", "Credit profiles", [
    ["cr-factors", "What goes into a credit score", "Identify score factors: payment history, amounts owed, length of history, types of credit and new credit"],
    ["cr-util", "Credit utilization and available credit", "Calculate and interpret utilization"],
    ["cr-dti", "Debt-to-income is separate", "Explain DTI as a lender affordability measure, not a standard score factor"],
    ["cr-apply", "Credit decisions", "Predict the effect of an action on a credit profile (recent applications, history length, mix)"]]),
  S("SSEC.H.26.e", "credit", "u3", "g15", "Bankruptcy", [
    ["bk-causes", "Causes of bankruptcy", "Identify common causes of personal bankruptcy"],
    ["bk-consequences", "Consequences of bankruptcy", "Describe consequences accurately, including that not every debt is discharged"]]),
  // G. Financial protection
  S("SSEC.I.27.b", "protect", "u4", "g13", "Types of insurance", [
    ["is-match", "Match the insurance to the risk", "Match auto, health, renters and property insurance to what they cover"],
    ["is-life", "Whole life and term life", "Compare whole and term life insurance"],
    ["is-flood-disab", "Flood and disability insurance", "Explain what flood and disability insurance cover and when you need them"]]),
  S("SSEC.I.27.c", "protect", "u4", "g13", "Insurance costs and benefits", [
    ["ic-terms", "Premium, deductible, limit and cost sharing", "Define the key terms and shared liability"],
    ["ic-oop", "Out-of-pocket calculations", "Calculate what you pay after a claim"],
    ["ic-tradeoff", "Trade-offs among policies", "Compare policies with different deductibles and premiums, and asset protection"]]),
  S("SSEC.I.29.a", "protect", "u5", "g16", "Consumer protection agencies", [
    ["ag-bank", "Banking: FDIC and NCUA", "Match deposit insurance agencies to banks and credit unions"],
    ["ag-invest", "Investments: SEC", "Describe the SEC's role in protecting investors"],
    ["ag-borrow-buy", "Borrowing and buying: CFPB and FTC", "Describe the CFPB's and FTC's roles"]]),
  S("SSEC.I.29.c", "protect", "u5", "g16", "Consumer legislation", [
    ["lw-tila", "Truth in Lending Act", "State the primary purpose of TILA"],
    ["lw-fdcpa", "Fair Debt Collection Practices Act", "State the primary purpose of the FDCPA"],
    ["lw-fcra", "Fair Credit Reporting Act", "State the primary purpose of the FCRA"],
    ["lw-fha", "Fair Housing Act", "State the purpose of the housing law the blueprint calls the Equal Housing Act"],
    ["lw-dodd", "Dodd-Frank Act", "State the primary purpose of Dodd-Frank"]]),
  S("SSEC.I.30.a", "protect", "u5", "g17", "Identity theft methods", [
    ["id-physical", "Dumpster diving, skimming and theft", "Identify physical identity-theft methods"],
    ["id-digital", "Phishing and data breaches", "Identify digital identity-theft methods"]]),
  S("SSEC.I.30.c", "protect", "u5", "g17", "Responding to identity theft", [
    ["ir-actions", "Responses and what they do", "Explain replacing cards, freezing credit, alerting officials and changing passwords"],
    ["ir-match", "Matching the action to the situation", "Choose the right response for a described situation"]]),
  S("SSEC.I.30.d", "protect", "u5", "g17", "Investment scams", [
    ["sc-ponzi", "Ponzi schemes", "Recognize and avoid Ponzi schemes"],
    ["sc-pump", "Pump-and-dump schemes", "Recognize and avoid pump-and-dump schemes"],
    ["sc-advance", "Advance-fee scams", "Recognize and avoid advance-fee scams"]]),
];

export const SKILLS = STANDARDS.flatMap((s) => s.skills.map((k) => ({ ...k, domain: s.domain, unit: s.unit, group: s.group, lesson: s.lesson, stdCode: s.code })));
export const SKILL_BY_ID = new Map(SKILLS.map((k) => [k.id, k]));
export const STD_BY_ID = new Map(STANDARDS.map((s) => [s.id, s]));
export const LESSON_STD = new Map(STANDARDS.map((s) => [s.lesson, s]));
export const DOMAIN_BY_ID = new Map(DOMAINS.map((d) => [d.id, d]));
export const GROUP_BY_ID = new Map(GROUPS.map((g) => [g.id, g]));
export const UNIT_BY_ID = new Map(UNITS.map((u) => [u.id, u]));
/** Skills that other skills rest on, used to put prerequisites before the lessons that need them. Lesson-level: [lesson, prerequisite lessons]. */
export const PREREQS = {
  "L-C18a": ["L-C17d"], "L-C19c": ["L-C19b"], "L-C20c": ["L-C17d"], "L-D32c": ["L-D32b"], "L-D32d": ["L-D32b", "L-D32c"], "L-D33b": ["L-D33a"],
  "L-E34b": ["L-E34a"], "L-E35c": ["L-E34a"], "L-E36a": ["L-E34a", "L-E34b"], "L-E36b": ["L-E36a"], "L-F37a": ["L-C17d", "L-C20c"], "L-F37b": ["L-F37a"], "L-F37c": ["L-F37a"],
  "L-G22c": [], "L-G25b": ["L-G25a"], "L-H24d": [], "L-H24a": ["L-H24d"], "L-H26b": ["L-H24a"], "L-H26e": ["L-H26b"], "L-I27c": ["L-I27b"], "L-I29c": ["L-I29a"], "L-I30c": ["L-I30a"],
};
export const LESSONS = STANDARDS.map((s) => ({ id: s.lesson, std: s.id, code: s.code, group: s.group, unit: s.unit, domain: s.domain, name: s.name, skills: s.skills.map((k) => k.id) }));
export const LESSON_BY_ID = new Map(LESSONS.map((l) => [l.id, l]));
