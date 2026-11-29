// Lessons: Macroeconomics (groups 10 and 11)
import { table, circularFlow } from "./figures.mjs";

const CF = circularFlow("Circular flow of the economy", [
  { id: "A", from: "Businesses", to: "Households", via: "product market" },
  { id: "B", from: "Households", to: "Businesses", via: "product market" },
  { id: "C", from: "Households", to: "Businesses", via: "resource market" },
  { id: "D", from: "Businesses", to: "Households", via: "resource market" },
], "A and C are real flows (goods and resources). B and D are money flows (spending and income).");

export const LESSONS_MACRO = {
  "L-E31a": {
    goal: "Read a circular-flow diagram and state the direction and purpose of each real and money flow.",
    vocab: [["Household", "A person or family that supplies resources and buys goods and services."], ["Business (firm)", "An organization that uses resources to produce goods and services."], ["Product market", "Where goods and services are bought and sold."], ["Resource (factor) market", "Where labor, land, capital and entrepreneurship are bought and sold."], ["Real flow", "A flow of goods, services or resources."], ["Money flow", "A flow of spending or income."]],
    explain: [
      "The circular flow shows how households and businesses depend on each other. Two markets connect them: the product market (goods and services) and the resource market (labor, land, capital).",
      "Real flows: goods and services flow from businesses to households through the product market (A). Resources such as labor flow from households to businesses through the resource market (C).",
      "Money flows in the opposite direction: households spend on goods and services, which is revenue for businesses (B). Businesses pay for resources with wages, rent, interest and profit, which is income for households (D).",
      "That is why it is a circle: spending becomes revenue, revenue is paid out as income, and income is spent again. To read any arrow, ask three questions: what is it carrying, which market is it in, and which way does it point?",
    ],
    fig: CF,
    story: { title: "Sam's paycheck", text: "Sam works at a bike shop (arrow C: Sam supplies labor to a business through the resource market). The shop pays Sam $600 a week (arrow D: wages flow to a household). Sam spends $40 on a pizza (arrow B: spending flows to a business through the product market), and the pizza shop hands over the pizza (arrow A: a good flows to a household). The pizza shop uses part of Sam's $40 to pay its own workers, who then spend their pay. The same dollars circle through the economy." },
    worked: { problem: "In the diagram, which arrow carries wages, rent and interest, and what is its purpose?", steps: ["Wages, rent and interest are payments for resources, so the arrow is in the resource market.", "Payments go from businesses to households.", "That is arrow D. Its purpose is to give households income so they can buy goods and services."], answer: "Arrow D: money flowing from businesses to households in the resource market, giving households income." },
    misconception: { wrong: "\"Households buy resources and businesses buy goods.\"", right: "It is the other way around: households sell resources to businesses and buy goods from businesses." },
    covers: { "cf-real": "You can trace the real flows of goods, services and resources.", "cf-money": "You can trace money flows: spending, wages, rent, interest and profit.", "cf-direction": "You can state the direction and purpose of a labeled arrow." },
  },
  "L-E34a": {
    goal: "Use GDP, real GDP, CPI and the unemployment rate to describe growth, price stability and full employment, including short calculations.",
    vocab: [["GDP", "The total value of final goods and services produced in a country in a year."], ["Real GDP", "GDP adjusted for price changes, so it measures the change in actual output."], ["CPI", "A price index that tracks the cost of a typical basket of consumer goods and services."], ["Inflation rate", "The percent change in the price level, often from the CPI."], ["Unemployment rate", "The percent of the labor force that is unemployed and looking for work."], ["Labor force", "People who are employed plus people who are unemployed and looking for work."]],
    explain: [
      "GDP by spending: GDP = C + I + G + (X − M), where C is consumption, I is business investment, G is government purchases, X is exports and M is imports. Government transfer payments such as Social Security are not part of G because they do not buy new goods or services. Used cars and stock purchases are not part of GDP either.",
      "Nominal GDP can rise just because prices rose. Real GDP removes the price changes, so growth in real GDP shows that actual output grew. Growth rate = (new − old) ÷ old.",
      "CPI measures price stability. Inflation rate = (new CPI − old CPI) ÷ old CPI. Rapid inflation reduces purchasing power, especially for people on fixed incomes.",
      "Unemployment rate = unemployed ÷ labor force, where the labor force is employed plus unemployed. People who are not looking for work (students, retirees, discouraged workers) are not counted. Full employment does not mean zero unemployment: some frictional and structural unemployment always exists.",
    ],
    fig: table("Spending components of GDP (example, billions of dollars)", ["Component", "Symbol", "Amount"], [["Consumption", "C", "$600"], ["Investment", "I", "$150"], ["Government purchases", "G", "$200"], ["Exports", "X", "$100"], ["Imports", "M", "$120"]], "GDP = 600 + 150 + 200 + (100 − 120) = $930 billion."),
    story: { title: "Two news headlines", text: "One headline says: 'Economy grows 8%!' Another says: 'Prices rose 8% this year.' Dana, who studies economics, realizes both can be true at once. If nominal GDP rose 8% but prices also rose 8%, then real GDP did not change; the economy simply produced the same amount at higher prices. Real GDP, which adjusts for price changes, is the number to watch for growth. The CPI, which tracks prices, shows price stability. And the unemployment rate shows whether people who want work have jobs." },
    worked: { problem: "In a town, 9,120 people are employed and 380 are unemployed and looking for work. What is the unemployment rate?", steps: ["Labor force = 9,120 + 380 = 9,500.", "Unemployment rate = 380 ÷ 9,500.", "380 ÷ 9,500 = 0.04, or 4%."], answer: "4%." },
    misconception: { wrong: "\"Rising GDP always means the economy produced more,\" or \"unemployment is everyone without a job.\"", right: "Nominal GDP can rise with prices alone, so use real GDP for growth. The unemployment rate counts only people without jobs who are actively looking." },
    covers: { "ind-gdp": "You can add consumption, investment, government purchases and net exports to find GDP.", "ind-realgdp": "You can use real GDP to measure growth and explain why it is adjusted for prices.", "ind-cpi": "You can calculate and interpret inflation using the CPI.", "ind-unemp-rate": "You can calculate the unemployment rate and explain full employment." },
  },
  "L-E34b": {
    goal: "Identify seasonal, frictional, structural and cyclical unemployment from a scenario by finding its cause.",
    vocab: [["Frictional unemployment", "Short-term unemployment while people search for or move between jobs."], ["Seasonal unemployment", "Unemployment caused by regular changes in the season."], ["Structural unemployment", "Unemployment caused by changes in industries or technology that leave workers' skills mismatched with available jobs."], ["Cyclical unemployment", "Unemployment caused by downturns in the business cycle."]],
    explain: [
      "Ask one question: why is this person unemployed? If they are between jobs or searching, it is frictional. If the work comes and goes with the calendar, it is seasonal. If their skills no longer match the jobs available because an industry shrank or technology changed, it is structural. If the economy is weak and employers cut jobs because sales fell, it is cyclical.",
      "Cyclical unemployment rises in recessions and falls in recoveries. Structural unemployment needs retraining. Frictional unemployment is normal and short. Seasonal unemployment is predictable.",
    ],
    story: { title: "Four people, four reasons", text: "Lena just graduated and is interviewing for her first job: frictional. Marco teaches skiing, and every April the lifts close: seasonal. Rhea mined coal for twenty years, but the plant switched to renewable energy, and her skills do not match the new openings: structural. Dev works at a car factory, and during a recession, car sales dropped and he was laid off, but he expects to return when sales recover: cyclical. Same label, 'unemployed,' but four very different causes and four very different fixes." },
    worked: { problem: "A software engineer is laid off when a recession cuts technology spending across the economy. Which type of unemployment is this?", steps: ["Cause: weak demand across the economy during a downturn.", "It is not a search period, not a season, and not a skill mismatch.", "That is cyclical unemployment."], answer: "Cyclical unemployment." },
    misconception: { wrong: "\"All unemployment is caused by recessions.\"", right: "Only cyclical unemployment is. Frictional, seasonal and structural unemployment exist even when the economy is strong." },
    covers: { "un-seasonal-frictional": "You can identify seasonal and frictional unemployment from the cause in a scenario.", "un-structural-cyclical": "You can identify structural and cyclical unemployment from the cause in a scenario." },
  },
  "L-E35c": {
    goal: "Explain how the Federal Reserve targets the federal funds rate, how its tools work, and how the rate affects borrowing, spending and the economy.",
    vocab: [["Monetary policy", "Actions by the Federal Reserve to influence interest rates and the money supply."], ["Federal funds rate", "The interest rate banks charge each other for overnight loans of reserve balances."], ["Open market operations", "The Fed buying or selling government securities."], ["Discount rate", "The interest rate the Fed charges banks that borrow from it."], ["Interest on reserve balances", "The interest rate the Fed pays banks on the reserves they hold at the Fed."], ["Expansionary policy", "Policy that lowers rates to encourage borrowing and spending."]],
    explain: [
      "The Federal Reserve (the Fed) is the nation's central bank. It sets a target for the federal funds rate, the overnight rate banks charge each other. Other interest rates, such as those on car loans, business loans and mortgages, tend to move in the same direction.",
      "In the classic textbook model, the Fed lowers rates by buying government securities, which adds to banks' reserves, and raises rates by selling securities, which removes reserves. The Fed also sets the discount rate it charges banks. Today the Fed mostly steers the federal funds rate with rates it administers, mainly the interest it pays on reserve balances, supported by open market operations. Reserve requirements have been set at zero since 2020. Your teacher may use the classic model; both lead to the same result: tools that push interest rates up or down.",
      "Lower rates make borrowing cheaper, so households buy more cars and homes, and businesses invest more. That raises spending and jobs, but can raise prices. Higher rates make borrowing more expensive, which slows spending and helps reduce inflation. The Fed lowers rates in a weak economy and raises them when inflation is too high.",
    ],
    story: { title: "A cheaper car loan", text: "When the Fed lowers its target rate, banks can borrow more cheaply, and soon the rate on a car loan falls from 8% to 6%. Ana's family, who were waiting, buys a car; the dealership orders more cars and hires another salesperson. Months later, if prices start rising too fast, the Fed raises its target. Car loans cost more, fewer families buy, and price pressure eases. The Fed never set the price of a single car. It changed the cost of borrowing, and the rest followed." },
    worked: { problem: "The economy is in a recession with high unemployment and low inflation. What will the Fed likely do, and what chain of effects does it start?", steps: ["Problem: weak spending and jobs, low inflation. The Fed wants to encourage spending.", "Action: lower the target for the federal funds rate (in the classic model, buy securities).", "Chain: lower rates → cheaper loans → more borrowing and spending → more output and jobs (with some risk of higher prices later)."], answer: "Lower the federal funds rate target to encourage borrowing and spending." },
    misconception: { wrong: "\"The Fed sets all interest rates and sets income taxes.\"", right: "The Fed targets one overnight rate and influences others; Congress and the President set taxes and spending (fiscal policy)." },
    covers: { "fed-target": "You can explain that the Fed targets the federal funds rate and why it raises or lowers it.", "fed-tools": "You can identify accurate Fed tools and separate them from fiscal tools such as taxes.", "fed-transmission": "You can connect the federal funds rate to other interest rates, borrowing, spending and the economy." },
  },
  "L-E36a": {
    goal: "Explain how taxing and spending decisions affect price stability, employment and growth, and select and justify a policy for given conditions.",
    vocab: [["Fiscal policy", "Government decisions about taxing and spending."], ["Expansionary fiscal policy", "Cutting taxes or raising spending to increase total demand."], ["Contractionary fiscal policy", "Raising taxes or cutting spending to reduce total demand."], ["Aggregate demand", "Total spending in the economy."]],
    explain: [
      "Fiscal policy is set by Congress and the President. Government spending is part of total spending, and taxes change how much households and businesses have to spend.",
      "Expansionary policy (cut taxes, raise spending) increases demand, which supports output and jobs in a recession, but can push prices up. Contractionary policy (raise taxes, cut spending) reduces demand, which can slow inflation, but can raise unemployment.",
      "To choose a policy, diagnose the problem. High unemployment, falling output and low inflation call for expansion. Low unemployment and fast inflation call for contraction. Then justify it in one sentence: 'The problem is X, so we should do Y because it changes demand in the needed direction.'",
    ],
    story: { title: "Two mayors", text: "Mayor Lee's town has just lost its biggest factory. Many are unemployed, and prices are flat. She increases spending on road repairs and cuts a local tax. Money flows to workers, who spend it in local shops. Mayor Kim's town is booming, and rents and prices are rising fast. She delays new projects and raises a fee. Spending cools, and prices stop climbing. Same tools, opposite directions, because the problems were opposite." },
    worked: { problem: "Unemployment is 9%, inflation is 1% and real GDP is falling. Choose and justify a fiscal policy.", steps: ["Diagnose: weak demand with low inflation.", "Prescription: expansionary policy (cut taxes or raise government spending).", "Justify: it raises total spending, which supports output and jobs, and inflation risk is low."], answer: "Expansionary fiscal policy, because demand is weak and inflation is low." },
    misconception: { wrong: "\"Cutting taxes always helps the economy.\"", right: "Tax cuts help when demand is weak. When inflation is high, they can make it worse. The right policy depends on conditions." },
    covers: { "fp-effects": "You can explain how taxes and spending affect prices, employment and growth.", "fp-select": "You can select and justify a policy for given economic conditions." },
  },
  "L-E36b": {
    goal: "Distinguish a budget deficit or surplus from the national debt and calculate how they change the debt.",
    vocab: [["Budget deficit", "In one year, government spending is greater than revenue."], ["Budget surplus", "In one year, revenue is greater than spending."], ["National debt", "The total amount the government owes from all past borrowing."], ["Flow", "An amount measured over a period, such as a year."], ["Stock", "An amount measured at a point in time, such as the total debt."]],
    explain: [
      "A deficit or surplus is the budget balance for one year: revenue minus spending. The national debt is the running total owed. A deficit is a flow; the debt is a stock.",
      "A deficit means the government borrows, so the debt rises by the deficit. A surplus lets the government pay down some debt, so the debt falls by the surplus (if used for that), but the debt does not disappear.",
      "To find the new debt: new debt = old debt + deficits − surpluses used to pay down the debt.",
    ],
    story: { title: "The household budget", text: "A family earns $60,000 and spends $66,000 this year, so it borrows $6,000 (the yearly deficit). If it already owed $20,000, it now owes $26,000. If next year it earns $60,000 and spends $58,000, it has a $2,000 surplus and could pay its debt down to $24,000. The yearly gap is the deficit or surplus. The total owed is the debt. A government is similar, only with trillions of dollars." },
    worked: { problem: "The debt is $25.0 trillion. Over three years the government runs deficits of $1.0 trillion and $0.8 trillion, then a $0.3 trillion surplus used to pay down debt. What is the debt now?", steps: ["Start: 25.0.", "Add the first deficit: 25.0 + 1.0 = 26.0.", "Add the second deficit: 26.0 + 0.8 = 26.8.", "Subtract the surplus: 26.8 − 0.3 = 26.5."], answer: "$26.5 trillion." },
    misconception: { wrong: "\"A budget surplus means the national debt is gone,\" or \"the deficit and the debt are the same.\"", right: "A surplus only reduces the debt a little. The deficit is for one year; the debt is the total." },
    covers: { "db-annual-vs-debt": "You can distinguish an annual budget balance from the outstanding debt.", "db-calc": "You can calculate how deficits and surpluses change the debt." },
  },
};
