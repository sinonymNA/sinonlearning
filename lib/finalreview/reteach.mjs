// The first thing a struggling student reads in each lesson: the idea in plain words, a short story told in beats, a picture that shows the same
// story (with "what to notice"), and one sentence to remember. Written for a student who just missed the question, not for a teacher.
// Rules (checked by tests): plain words, short beats, any numbers in the story match the picture, and "remember" makes sense on its own.
import { sd, pc } from "./figures.mjs";

export const RETEACH = {
  // ---------------- Unit 1: Economic decision-making and systems ----------------
  "L-C17d": {
    big: "Every choice means giving something up. Your opportunity cost is the one best thing you gave up. Not everything. Just the next-best option.",
    story: { title: "Jordan's Saturday", beats: ["Jordan has one free Saturday.", "His choices, best to worst: study for Monday's exam, go to the lake, sleep in. He also needs bus money, so he takes a $72 shift at the car wash.", "He gave up studying, the lake and sleeping in. But studying was the best of those.", "So his opportunity cost is the study time. The $72 is what he got, not what he gave up."] },
    remember: "Opportunity cost is the single next-best choice you gave up, not a list and not the price you paid.",
  },
  "L-C18a": {
    big: "Smart choices are about \"one more.\" Do one more if the extra benefit is at least as big as the extra cost. Stop when it is not.",
    story: { title: "The last slice", beats: ["Every slice of pizza costs Eli $2.", "Slice 1 is worth $5 to him, slice 2 is worth $4, slice 3 is worth $3, slice 4 is worth $2, slice 5 is worth $1.", "Slices 1 to 4 are worth at least $2, so he eats them.", "Slice 5 is worth only $1, less than its $2 cost. He stops at four."] },
    remember: "Compare the extra benefit and the extra cost of just the next one. Keep going while the benefit is at least the cost.",
  },
  "L-C19b": {
    big: "Countries decide what to make and who gets it in different ways. Each way is good at some goals and weaker at others.",
    story: { title: "Three towns, one bakery each", beats: ["In Planton, the government decides how much bread to bake. Everyone gets some, but lines are long and bread is stale. (command)", "In Marketville, bakers compete. Bread is fresh and cheap, but a family with no income may go hungry. (market)", "In Mixedburg, bakers compete, and the town also helps families in need. (mixed)", "Each town traded one goal, like freedom or fairness, for another."] },
    notice: "Look across a row: each system leans toward some goals and away from others.",
    remember: "No system wins every goal. Every real economy is mixed, and every choice trades one goal for another.",
  },
  "L-C19c": {
    big: "Government does certain jobs in every economy: protect rights, enforce contracts, provide things like roads, and set rules. How much it does depends on the system.",
    story: { title: "The fireworks problem", beats: ["A town wants a Fourth of July fireworks show.", "Everyone can watch, even people who never pay. So if it depends on donations, too few people pay.", "The town uses a small tax to pay for the show. That is government providing a public good.", "When the fireworks company breaks its contract, a court makes it pay. That is another government job."] },
    notice: "Read down a column to see how big government's role is in each system.",
    remember: "A command economy is when government controls most production. In a mixed economy, government sets rules and provides some services while private businesses make most decisions.",
  },
  "L-C20a": {
    big: "Human capital is the skills, knowledge and health a person has. Investing in it helps a worker make more, which raises pay, creates jobs and improves how people live.",
    story: { title: "Maya's welding certificate", beats: ["Maya earns $12 an hour at a store.", "She takes a nine-month welding course.", "A factory hires her at $22 an hour, because she can build more parts with fewer mistakes.", "The factory grows and hires more graduates. Her training helped her, her boss and her town."] },
    remember: "Education, training and good health make workers more productive, and productive workers raise living standards for everyone.",
  },
  "L-C20c": {
    big: "When people each do what they are best at and then trade, everyone ends up with more. A fair trade happens only when both sides expect to be better off.",
    story: { title: "Kim and Lou", beats: ["Kim and Lou each need a fence painted and a lawn mowed.", "Kim paints in 2 hours but mows in 4. Lou mows in 2 hours but paints in 4.", "Alone, each needs 6 hours.", "If Kim paints both fences and Lou mows both lawns, each is done in 4 hours. Both save 2 hours."] },
    remember: "Specialize in what you do best, then trade. Voluntary, honest trade makes both sides better off.",
  },

  // ---------------- Unit 6: Microeconomics ----------------
  "L-D32b": {
    big: "Supply is how much sellers will offer at each price. If making a product gets cheaper or easier, supply goes up and the curve shifts right. If it gets harder or costlier, supply goes down and the curve shifts left.",
    story: { title: "The orange storm", beats: ["A storm knocks down a third of Florida's orange trees.", "Growers have fewer oranges to sell at every price, so supply shifts left, from S1 to S2.", "At the old price of $10 a box, shoppers want more than there is, so the price climbs to $12.", "At $12, people buy fewer boxes: 60 thousand instead of 80 thousand. Shoppers did not change. Only supply did."] },
    fig: sd({ title: "A storm cuts the orange supply", curves: [{ id: "S1", kind: "S", a: 2, b: 0.1, label: "S1", dashed: false }, { id: "S2", kind: "S", a: 6, b: 0.1, label: "S2", dashed: true }, { id: "D", kind: "D", a: 18, b: -0.1, label: "D", dashed: false }], eqs: [["S1", "D", "E1"], ["S2", "D", "E2"]], annotate: true, shift: { from: "S1", to: "S2", text: "Supply falls" }, xLabel: "Boxes of oranges (thousands)", yLabel: "Price per box" }),
    notice: "Supply moved left, from S1 to S2. The crossing point moved from E1 to E2: the price went up ($10 to $12) and the quantity went down (80 to 60).",
    remember: "Supply shifts only when something besides the price changes, like costs, technology, weather or the number of sellers. A price change alone just moves along the curve.",
  },
  "L-D32c": {
    big: "Demand is how much buyers want at each price. Demand shifts when something other than the price changes: income, tastes, the number of buyers, what people expect, or the price of a related good.",
    story: { title: "Coffee gets pricey", beats: ["The price of coffee jumps, so Sam drinks tea instead. Millions of people do the same.", "Tea did not change, but more people want it at every price. Demand for tea shifts right, from D1 to D2.", "Tea sellers sell more, and the price rises a little: from $10 to $11 a box, and from 80 to 90 thousand boxes.", "Coffee is different: its own price rose, so people buy less of it. That is a move along coffee's curve, not a shift."] },
    fig: sd({ title: "More people want tea", curves: [{ id: "S", kind: "S", a: 2, b: 0.1, label: "S", dashed: false }, { id: "D1", kind: "D", a: 18, b: -0.1, label: "D1", dashed: false }, { id: "D2", kind: "D", a: 20, b: -0.1, label: "D2", dashed: true }], eqs: [["S", "D1", "E1"], ["S", "D2", "E2"]], annotate: true, shift: { from: "D1", to: "D2", text: "Demand rises" }, xLabel: "Boxes of tea (thousands)", yLabel: "Price per box" }),
    notice: "Demand moved right, from D1 to D2. The crossing point moved up and to the right: the price rose ($10 to $11) and the quantity rose (80 to 90).",
    remember: "If the product's own price changes, buyers move along the demand curve. If something else changes how much buyers want, the whole curve shifts.",
  },
  "L-D32d": {
    big: "Sometimes the government sets a price by law. A price ceiling is a highest legal price; set below the market price, it causes a shortage. A price floor is a lowest legal price; set above the market price, it causes a surplus.",
    story: { title: "The rent cap", beats: ["Rent in a city is $1,000 a month. Leaders think that is too high.", "They pass a law: no apartment may rent for more than $600. That is a price ceiling.", "At $600, 12,000 families want apartments, but landlords offer only 4,000.", "8,000 families are left without one. That gap is a shortage, and the waiting lists grow."] },
    fig: pc({ title: "A rent cap below the market rent", demand: { a: 18, b: -0.1 }, supply: { a: 2, b: 0.1 }, line: 6, label: "rent cap", annotate: true, yMul: 100, yLabel: "Rent per month", xLabel: "Apartments (hundreds)", alt: "A rent cap of $600 sits below the market rent of $1,000. At $600, 120 hundred apartments are wanted and 40 hundred are offered, a shortage of 80 hundred." }),
    notice: "The cap line sits below the point where supply and demand cross. At $600, buyers want 120 (hundred) apartments but sellers offer 40 (hundred). The gap between them is the shortage.",
    remember: "Ceiling = maximum price, set below the market price = shortage. Floor = minimum price, set above the market price = surplus.",
  },
  "L-D33a": {
    big: "A business can be owned by one person, by partners, or as a corporation owned by shareholders. They differ in who decides, who is at risk if things go wrong, and how they are taxed.",
    story: { title: "Three bakeries", beats: ["Ana owns her bakery alone (a sole proprietorship). Every decision is hers, but if she is sued, her house is at risk.", "Ben runs a bakery with two partners (a partnership). They share the work, but each can be on the hook for the others' debts.", "A third bakery becomes a corporation and sells shares to open fifty stores.", "If the corporation fails, shareholders lose only what they paid for their shares. Their houses are safe."] },
    notice: "Compare the liability row: owners of a corporation are usually protected; sole owners and general partners usually are not.",
    remember: "Generally, sole owners and general partners are personally liable for business debts; corporation shareholders can lose only what they invested.",
  },
  "L-D33b": {
    big: "Markets are sorted by how many sellers there are, how easy it is for new sellers to join, and how different the products are.",
    story: { title: "Four kinds of sellers", beats: ["Farmers market: many sellers, identical eggs. Nobody can charge more than the going price. (pure competition)", "Main Street: fifteen pizza shops, each with its own recipe. (monopolistic competition)", "Airport: three airlines that watch each other's prices. (oligopoly)", "Water company: the only one in town. (monopoly)"] },
    notice: "Count the sellers in each column, then check how hard it is for a new seller to get in.",
    remember: "One seller is a monopoly. A few big sellers is an oligopoly. Many sellers with different products is monopolistic competition. Many sellers with identical products is pure competition.",
  },
  "L-E31a": {
    big: "Money and things move in a big circle. Households sell their work to businesses and get paid. Then households spend that pay buying goods from businesses.",
    story: { title: "Sam's paycheck", beats: ["Sam works at a bike shop. His work goes to the business (arrow C).", "The shop pays Sam $600 (arrow D).", "Sam spends $40 at a pizza shop (arrow B).", "The pizza shop gives Sam a pizza (arrow A). The shop then uses Sam's money to pay its own workers, and the circle keeps going."] },
    notice: "Top half: households buy goods (A and B). Bottom half: households sell work and get paid (C and D). A and C are things; B and D are money.",
    remember: "Households sell resources (like work) to businesses and buy goods from them. Money and things always flow in opposite directions.",
  },
  "L-E34a": {
    big: "Three numbers tell you how an economy is doing: real GDP (how much it makes), the inflation rate from the CPI (how fast prices rise), and the unemployment rate (how many people looking for work cannot find it).",
    story: { title: "Two headlines", beats: ["One headline says, 'Economy grows 8%!'", "Another says, 'Prices rose 8% this year.'", "If spending rose 8% only because prices rose 8%, the country did not actually make more stuff.", "That is why we use real GDP, which takes out price increases, to measure growth."] },
    fig: null,
    remember: "Real GDP measures growth, the CPI measures prices, and the unemployment rate counts only people without a job who are looking for one.",
  },
  "L-E34b": {
    big: "There are four reasons people are unemployed. Find the cause and you have the type.",
    story: { title: "Four people, four reasons", beats: ["Lena just graduated and is looking for her first job: frictional (between jobs).", "Marco is a ski instructor, and the slopes close every spring: seasonal.", "Rhea's coal-mining skills are not needed anymore after the plant changed: structural (skills no longer match).", "Dev was laid off from a car factory during a recession: cyclical (weak economy)."] },
    remember: "Frictional = between jobs. Seasonal = time of year. Structural = skills no longer match. Cyclical = a slow economy.",
  },
  "L-E35c": {
    big: "The Federal Reserve (the Fed) controls how expensive it is to borrow money. Lower rates make people borrow and spend more; higher rates make them borrow and spend less.",
    story: { title: "The car loan", beats: ["The economy is slow, so the Fed lowers its target interest rate.", "Car loans drop from 8% to 6%, and Ana's family buys a car.", "The dealer sells more and hires another worker.", "Later, prices rise too fast, so the Fed raises rates. Loans cost more, people buy less, and prices calm down."] },
    remember: "The Fed lowers rates to speed up a slow economy and raises rates to cool down rising prices. Congress and the President handle taxes and spending.",
  },
  "L-E36a": {
    big: "The government can change its own spending and taxes to steady the economy. That is fiscal policy. Weak economy: spend more or cut taxes. Overheating with high inflation: spend less or raise taxes.",
    story: { title: "Two mayors", beats: ["Mayor Lee's town just lost its biggest factory. Many people are out of work.", "She spends more on road repairs and cuts a local tax. People get paid and spend money in local shops.", "Mayor Kim's town is booming, and prices are rising fast.", "She delays new projects and raises a fee. Spending slows and prices calm down. Same tools, used in opposite directions."] },
    remember: "Choose the policy that fixes the problem: spend more or tax less when the economy is weak; spend less or tax more when inflation is high.",
  },
  "L-E36b": {
    big: "A deficit is when the government spends more than it takes in during one year. The debt is the total it owes from all the years added together.",
    story: { title: "The family budget", beats: ["A family already owes $20,000.", "This year they earn $60,000 and spend $66,000, so they borrow $6,000. That is a $6,000 deficit.", "Now they owe $26,000. That is their debt.", "Next year they spend $2,000 less than they earn, a surplus, and pay the debt down to $24,000."] },
    remember: "Deficit = one year's gap. Debt = the total owed. Each deficit adds to the debt; each surplus subtracts from it.",
  },

  // ---------------- Unit 7: Macroeconomics and international trade ----------------
  "L-F37a": {
    big: "Even if one side is better at everything, both can gain from trade. Each should make the thing it gives up the least to make. That is comparative advantage.",
    story: { title: "The star pitcher", beats: ["A baseball team's best player is the best pitcher and the best catcher.", "But every inning he catches, the team loses its best pitcher, and that costs a lot.", "The backup catcher gives up much less by catching.", "So the star pitches and the backup catches. The team wins more. Countries trade the same way."] },
    remember: "Specialize where your opportunity cost is lowest, not where you are simply better. Both sides gain from that kind of trade.",
  },
  "L-F37b": {
    big: "A tariff is a tax on imports. A quota is a limit on how much can be imported. Both protect some local businesses but raise prices for buyers.",
    story: { title: "The steel tariff", beats: ["A country puts a 25% tax on imported steel.", "Local steel makers win: they sell more and hire workers.", "But car makers pay more for steel, so cars cost more, and some car jobs are cut.", "Other countries tax this country's farm goods in return. A few groups win; many others lose."] },
    remember: "Trade barriers help the protected industry and hurt buyers and other industries, usually through higher prices.",
  },
  "L-F37c": {
    big: "Georgia's ports connect its businesses to the world. Savannah handles shipping containers, Brunswick handles cars and big machines, and inland ports move containers by train to and from Savannah.",
    story: { title: "A car's journey", beats: ["A foreign automaker builds a plant in Georgia.", "Parts arrive in containers at the Port of Savannah and travel by train to the inland port near Gainesville.", "Finished cars drive onto ships at the Port of Brunswick.", "Along the way, Georgians get jobs at the plant, the rail yard, warehouses and trucking companies."] },
    notice: "Savannah and Brunswick are on the coast. Gainesville is far inland in the northeast, connected to Savannah by rail.",
    remember: "Savannah = containers. Brunswick = cars and machinery. Inland ports = rail-linked terminals that bring the seaport closer to businesses inland.",
  },

  // ---------------- Unit 2: Careers, paychecks and budgeting ----------------
  "L-G21b": {
    big: "Money for life after high school comes in three kinds: money you earn (a job or work-study), money you are given (scholarships and grants), and money you borrow (loans you pay back with interest).",
    story: { title: "Mia adds it up", beats: ["College costs Mia $20,000 a year.", "A scholarship gives her $6,000 and a grant gives $2,000. She does not pay those back.", "She has $4,000 saved from her summer job.", "That leaves $8,000 she must borrow, and every borrowed dollar comes back with interest."] },
    notice: "Sort each source into earned, awarded or borrowed. Only the borrowed money has to be repaid.",
    remember: "Use free money (scholarships and grants) and earned money first. Borrow only what is left, because loans must be repaid with interest.",
  },
  "L-G22c": {
    big: "Gross pay is what you earn. Net pay is what you actually take home. The difference is taxes and other deductions.",
    story: { title: "Alex's first paycheck", beats: ["Alex works 40 hours at $25 an hour, so the gross pay is $1,000.", "Taxes come out: federal, state, Social Security and Medicare.", "Alex also chose to put money into a retirement plan and pay for health insurance.", "After everything, Alex takes home $708.50. That is the net pay."] },
    remember: "Net pay = gross pay minus every deduction. Some deductions are required (taxes); some are your choice (retirement, insurance).",
  },
  "L-G25a": {
    big: "Different taxes are charged on different things: what you earn, what you buy, what you own, what you sell for a profit, and very large estates left after someone dies.",
    story: { title: "One year of taxes", beats: ["Nia earns a paycheck, so she pays income tax.", "She buys a jacket, so she pays sales tax.", "Her parents own a house, so they pay property tax.", "Her uncle sells stock for $600 more than he paid, so he owes capital gains tax on that $600."] },
    notice: "Each row shows what a tax is charged on. Match the thing in the question to the row.",
    remember: "Income tax: earnings. Sales tax: purchases. Property tax: what you own. Capital gains tax: profit from selling. Estate tax: very large estates.",
  },
  "L-G25b": {
    big: "To compare taxes, look at the percent of income each person pays, not the dollar amount. Progressive: higher earners pay a bigger percent. Regressive: lower earners pay a bigger percent. Proportional: everyone pays the same percent.",
    story: { title: "Same tax, different weight", beats: ["The Ortiz family earns $24,000 and pays $1,200 in sales tax.", "The Park family earns $120,000 and also pays $1,200 in sales tax.", "$1,200 is 5% of the Ortiz income but only 1% of the Park income.", "The lower-income family pays a bigger share, so this tax is regressive."] },
    notice: "Divide the tax by the income for each row, then see whether the percent goes up or down as income rises.",
    remember: "Divide tax by income. If the percent rises with income it is progressive, if it falls it is regressive, and if it stays the same it is proportional.",
  },
  "L-G28a": {
    big: "Employers look for people who are on time, work hard, manage their time, work well with others, and speak up early when there is a problem.",
    story: { title: "The flat tire", beats: ["Jay's shift starts at 9:00, but at 8:30 his tire goes flat.", "He texts his boss right away: 'Flat tire. I will be there by 9:20 and stay late to make up the time.'", "When he arrives, he gets to work and thanks his team for covering.", "His boss trusts him more, not less, because he was honest and early."] },
    remember: "When something goes wrong at work, tell the right person early, be honest, and bring a plan to fix it.",
  },
  "L-G28b": {
    big: "What you post online can follow you. Employers check it, and posting private details can let others steal from you.",
    story: { title: "Two applicants", beats: ["Two students apply for the same summer job, and the manager looks them up.", "One posted photos of a robotics project. The other posted about skipping work and insulting a boss.", "The manager hires the first one.", "The second student had also posted a photo of a debit card with the number showing, and a stranger used it."] },
    remember: "Assume anything you post can be seen and saved by anyone, including future employers and thieves.",
  },

  // ---------------- Unit 3: Credit, debt and banking ----------------
  "L-H23c": {
    big: "Cash, debit cards, credit cards, prepaid cards and payment apps all work differently. The key question is: whose money is being spent, and what protection do you get if something goes wrong?",
    story: { title: "The stolen card number", beats: ["Thieves charge $400 on Leo's card.", "If it was his debit card, the $400 is gone from his bank account while the bank investigates.", "If it was his credit card, it is the bank's money; he disputes the charge and his own money is never touched.", "His phone app was linked to that credit card, so it had the same protection."] },
    notice: "Compare where the money comes from and the protection for each method.",
    remember: "Debit spends your own money right away. Credit spends the lender's money first. A payment app works like whatever card or account is behind it.",
  },
  "L-H24a": {
    big: "To compare loans, look at the total amount you will pay back and what you could lose, not the friendly name on the sign.",
    story: { title: "A $1,000 emergency", beats: ["Jamal needs $1,000 for a car repair.", "The payday lender wants $1,150 back in two weeks. The title lender wants $1,250 in a month and could take his car.", "His bank wants $1,062 over a year. The credit union wants $1,049 over a year.", "He picks the credit union: it costs the least and does not put his car at risk."] },
    notice: "Look at the 'total to repay' column first, then the 'collateral' column.",
    remember: "Compare total cost, time to repay and what you could lose. A small fee over a short time can be a very expensive loan.",
  },
  "L-H24d": {
    big: "Interest is the price of borrowing money, or the reward for saving it. Simple interest is paid only on the original amount. Compound interest is also paid on the interest you already earned.",
    story: { title: "Two savers", beats: ["Rae and Kai each save $1,000 at 5%.", "Rae gets simple interest: $50 every year.", "Kai gets compound interest: $50 the first year, then 5% of $1,050 the next year, and so on.", "After three years, Rae has $1,150 and Kai has $1,157.63. Over many years, the gap grows big."] },
    notice: "Compare the two columns year by year. The compound column grows a little faster each year.",
    remember: "Compound interest earns interest on interest, so it grows faster over time. That helps savers and hurts people who leave debt unpaid.",
  },
  "L-H26b": {
    big: "Your credit score shows how well you have handled debt: paying on time, how much of your limits you use, and how long you have had credit. Lenders also check your debt-to-income ratio, which is separate from the score.",
    story: { title: "Great score, still denied", beats: ["Tess has a great 790 credit score because she always pays on time.", "She applies for a mortgage and is turned down.", "Her monthly debts are $2,400 and her monthly income is $5,000, so 48% of her income already goes to debt.", "After she pays off her car loan, that drops to 30%, and she is approved."] },
    notice: "These are the main things a credit score looks at. Notice that income is not one of them.",
    remember: "The score shows whether you pay. Debt-to-income shows whether you can afford more. Lenders check both.",
  },
  "L-H26e": {
    big: "Bankruptcy is a legal way to get help when you cannot pay your debts. It can wipe out some debts, but not all, and it hurts your credit for years.",
    story: { title: "A bad year", beats: ["Hector loses his job just as his daughter needs surgery.", "With no savings, he puts rent and food on credit cards.", "Months later he owes far more than he can pay.", "Bankruptcy could erase some card and medical debt, but not child support, and it would stay on his credit report for years."] },
    remember: "Bankruptcy can relieve some debts but not all of them, and it has long-lasting effects on your credit.",
  },

  // ---------------- Unit 4: Transportation, housing and insurance ----------------
  "L-I27b": {
    big: "Insurance means paying a small amount regularly so you are protected from a big loss. Each type covers a different risk, so match the risk to the policy.",
    story: { title: "The pipe and the flood", beats: ["A pipe bursts in Eli's apartment and ruins his furniture and TV.", "His landlord's insurance fixes the building, but not Eli's things.", "Luckily, Eli bought renters insurance for $15 a month, which covers his belongings.", "Down the street, a house floods. The owner's home policy does not cover floods, and he had no flood insurance."] },
    notice: "Find the risk in the left column, then read across to the policy that covers it.",
    remember: "Renters insurance covers your belongings, not the building. Floods usually need their own flood policy.",
  },
  "L-I27c": {
    big: "The premium is what you pay every month for insurance. The deductible is what you pay first when you use it. Usually a lower premium means a higher deductible.",
    story: { title: "Elena picks a plan", beats: ["Plan A costs more each month but has a low deductible.", "Plan B costs $40 less each month but has a $2,000 deductible.", "Elena is healthy and has $3,000 saved for emergencies, so she can handle the high deductible. She picks Plan B.", "Her friend Omar has no savings, so a big deductible would hurt him. He picks Plan A."] },
    notice: "Compare the monthly cost with what you would pay if something went wrong.",
    remember: "Pick a high deductible only if you could pay it if something happened. Out-of-pocket cost = deductible + your share after that, up to the limit.",
  },

  // ---------------- Unit 5: Protecting and growing money ----------------
  "L-I29a": {
    big: "Government agencies protect your money. The FDIC and NCUA insure bank and credit union deposits. The SEC watches investing. The FTC stops scams and false ads. The CFPB protects people who borrow and bank.",
    story: { title: "Five letters, five jobs", beats: ["Maya's bank deposits are insured by the FDIC, up to $250,000.", "Her cousin's credit union deposits are insured by the NCUA.", "A fake stock tip is something the SEC investigates. A false ad goes to the FTC.", "When her mortgage company makes a mistake, she complains to the CFPB."] },
    notice: "Find the problem, then read across to the agency that handles it.",
    remember: "FDIC and NCUA insure deposits (not investments). SEC = investing. FTC = scams and false ads. CFPB = borrowing and banking.",
  },
  "L-I29c": {
    big: "Several laws protect people who borrow money, rent homes, or have credit reports. Each law fixes a different problem.",
    story: { title: "Five problems, five laws", beats: ["A lender must show Ravi the APR and total cost of his loan: the Truth in Lending Act.", "A debt collector calls him at 11 p.m. and threatens to call his boss. That is not allowed: the Fair Debt Collection Practices Act.", "He finds an account on his credit report that is not his and disputes it: the Fair Credit Reporting Act.", "His sister is turned away by a landlord because of her family's country of origin. That is illegal: the Fair Housing Act."] },
    notice: "Match the problem in the question to the purpose of each law.",
    remember: "Truth in Lending = loan costs shown. Fair Debt Collection = collectors' limits. Fair Credit Reporting = accurate credit reports. Fair Housing = no housing discrimination. Dodd-Frank = created the CFPB after the 2008 crisis.",
  },
  "L-I30a": {
    big: "Identity thieves get your information in a few main ways: digging through trash, card skimmers, fake messages (phishing), stealing wallets or mail, and hacking companies (data breaches).",
    story: { title: "One bad week", beats: ["Monday: Sam throws away a credit card offer, and someone digs it out of the trash.", "Tuesday: he uses a gas pump with a hidden card reader (a skimmer).", "Wednesday: a fake text says his bank account is locked and asks him to log in (phishing).", "Thursday: a company he uses gets hacked (a data breach)."] },
    notice: "Each row is a different method. Look at how the thief got the information.",
    remember: "Phishing tricks you into giving your information. A data breach steals it from a company. Thieves also use trash, card skimmers and stolen mail.",
  },
  "L-I30c": {
    big: "If your information is stolen, match the fix to what was taken: replace a stolen card, change passwords that leaked, and freeze your credit if your Social Security number was taken.",
    story: { title: "Priya's call from the bank", beats: ["Her bank calls about charges she did not make. She has the card canceled and replaced.", "Her password may have leaked, and she used it on many sites, so she changes all of them.", "Her Social Security number was stolen, so she freezes her credit at the three credit bureaus.", "Three problems, three different fixes."] },
    notice: "Find what was stolen in the left column, then read the action next to it.",
    remember: "Stolen card: replace it. Leaked password: change it everywhere. Stolen Social Security number: freeze your credit and report it.",
  },
  "L-I30d": {
    big: "Scams promise easy money. Watch for guaranteed high returns, pressure to act fast, and fees you must pay first. Those are red flags.",
    story: { title: "Too good to be true", beats: ["Dan is promised 20% a month, guaranteed. The checks come on time, so he invests more. It is a Ponzi scheme: early checks are paid with new people's money, and it collapses.", "His sister gets a text about a cheap stock 'about to explode.' It is a pump-and-dump.", "His cousin gets an email about an inheritance that requires a $500 fee first. It is an advance-fee scam.", "Each used a different hook, but all promised quick money."] },
    notice: "Each row is a scam with its hook and its warning sign.",
    remember: "Guaranteed high returns, pressure to hurry, and up-front fees are signs of a scam. Walk away and report it.",
  },
};
