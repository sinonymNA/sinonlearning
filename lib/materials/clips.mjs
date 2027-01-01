// One short film clip for every lesson of Economics and AP World: the "Watch and Listen" slide, the player on the slides, the list on
// the unit's page, and the script that puts the films into Google Slides all come from here.
// Films are YouTube's and are only ever played by YouTube's own player, visible and uncovered. Never copy a film, its picture or its words.
// The times were chosen from each film's transcript (PBS and TED are exact, Crash Course and the like can be a few seconds off).
// Never write the answer to a question here: this file is public. The answers are in the locked speaker notes.

/** YouTube id: [title, who made it] */
const FILMS = {
  "3ez10ADR_gM": ["Intro to Economics: Crash Course Econ #1", "Crash Course"],
  "B43YEW2FvDs": ["Economic Systems and Macroeconomics: Crash Course Economics #3", "Crash Course"],
  "e7S8jWh6AEs": ["The paradox of value - Akshita Agarwal", "TED-Ed"],
  "13JOGWzY8kE": ["Market Failures, Taxes, and Subsidies: Crash Course Economics #21", "Crash Course"],
  "UHiUYj5EA0w": ["Productivity and Growth: Crash Course Economics #6", "Crash Course"],
  "NI9TLDIPVcs": ["Specialization and Trade: Crash Course Economics #2", "Crash Course"],
  "a9NRBY96R0U": ["5 Life-Changing Ways to Get an Education Without Going Broke!", "How to Adult"],
  "L6cjyTaExCQ": ["How to Pay for College", "Crash Course"],
  "9EHnyCM-5ok": ["How to Weigh Job Benefits", "Two Cents"],
  "HQbEU5Vqsk4": ["Is It Okay to Rent?", "Two Cents"],
  "TtJXl6pk0Z4": ["How Cars Keep You POOR!", "Two Cents"],
  "Fu1C-oBdsMM": ["Juan Enriquez: Your online life, permanent as a tattoo", "TED"],
  "MA0vDPrRhJc": ["What College Majors Are Worth the Money?", "Two Cents"],
  "y_4zOX9Pw0Q": ["How \"No Tax on Tips\" Could Backfire", "Two Cents"],
  "ujdN7uK5kDk": ["How to Do Your Taxes EXPLAINED!", "How to Adult"],
  "7Qtr_vA3Prw": ["Taxes: Crash Course Economics #31", "Crash Course"],
  "VaD1pjVOuJc": ["What You Need to Do Your Taxes", "How to Adult"],
  "sVKQn2I4HDM": ["Budgeting Basics!", "Two Cents"],
  "Nd8ztl2uvzo": ["How To Start Using Your Checking Account Properly", "The Financial Diet"],
  "UlvdEvO63co": ["Master Your Cards in 4 Minutes: Debit Vs Credit EXPLAINED!", "How to Adult"],
  "1BSFyrxzZ4s": ["Is It Evil to Be a Billionaire?", "Two Cents"],
  "Dugn51K_6WA": ["Money and Finance: Crash Course Economics #11", "Crash Course"],
  "CxHarNKW7Go": ["Is Cash Going Extinct?", "Two Cents"],
  "p7HKvqRI_Bo": ["How does the stock market work? - Oliver Elfenbaum", "TED-Ed"],
  "CMQLdJa64Wk": ["How do investors choose stocks? - Richard Coffin", "TED-Ed"],
  "249Gc7FDWRI": ["How Risky Is The Stock Market?", "Two Cents"],
  "lfNYafIYcKw": ["Are Payday Loans Ever a Good Idea?", "Two Cents"],
  "ozbGWLtZdoY": ["What Goes Into Your Credit Score?", "Two Cents"],
  "VrOB35_7QCE": ["How to Build Credit from Scratch!", "Two Cents"],
  "PvEUj_mRfIo": ["Tips For Getting Out of Debt", "Two Cents"],
  "l4jZGA-Vdt4": ["From Rags to Riches: The Story of Alonzo Herndon", "GPB Education"],
  "AgBhy8iXjpI": ["Is Whole Life Insurance a Scam?", "Two Cents"],
  "vP-lKedQ1Dg": ["Health Insurance Terms You Need to Know (in the U.S.)", "How to Adult"],
  "x0mTQjshRUo": ["Car Insurance Companies Are Ripping You Off", "Two Cents"],
  "x2AOJbDnoyE": ["Banking Scams Just Got a Lot Easier", "Two Cents"],
  "jZBDwAzwWnU": ["We Bought An AI Product To Explain Why Online Shopping Is Broken", "Two Cents"],
  "qNS77ruuSWg": ["How Can I Avoid Hidden Fees?", "Two Cents"],
  "_GzE99AmAQU": ["Hackers & Cyber Attacks: Crash Course Computer Science #32", "Crash Course"],
  "00M-hiXwCek": ["Recovering from Identity Theft", "Federal Trade Commission"],
  "SBGfHk91Vrk": ["How to spot a pyramid scheme - Stacie Bosley", "TED-Ed"],
  "3midaQqm7NM": ["Marginal Analysis, Roller Coasters, Elasticity, and Van Gogh: Crash Course Economics #18", "Crash Course"],
  "g9aDizJpd_s": ["Supply and Demand: Crash Course Economics #4", "Crash Course"],
  "TyGoMtXLLBU": ["What They Don't Want You To Know About Rent Control", "Two Cents"],
  "1-xiSOvgNvw": ["Legal Basics and Business Entity Formation: Crash Course Business Entrepreneurship #5", "Crash Course"],
  "PCcVODWm-oY": ["Game Theory and Oligopoly: Crash Course Economics #26", "Crash Course"],
  "Sb_-wfmJnHA": ["Monopolies and Anti-Competitive Markets: Crash Course Economics #25", "Crash Course"],
  "d8uTB5XorBw": ["Macroeconomics: Crash Course Economics #5", "Crash Course"],
  "XNu5ppFZbHo": ["What gives a dollar bill its value? - Doug Levinson", "TED-Ed"],
  "1dq7mMort9o": ["What's all the Yellen About? Monetary Policy and the Federal Reserve: Crash Course Economics #10", "Crash Course"],
  "3sUCSGVYzI0": ["Deficits & Debts: Crash Course Economics #9", "Crash Course"],
  "GkxFr_mDrzU": ["Tariffs, Explained By PBS", "Two Cents"],
  "WUnjOWPweb8": ["How the Port of Savannah Impacts Georgia's Economy", "GPB Education"],
  "geoe-6NBy10": ["Imports, Exports, and Exchange Rates: Crash Course Economics #15", "Crash Course"],
  "sohXPx_XZ6Y": ["Mesopotamia: Crash Course World History #3", "Crash Course"],
  "3PszVWZNWVA": ["Fall of The Roman Empire...in the 15th Century: Crash Course World History #12", "Crash Course"],
  "8Nn5uqE3C9w": ["Buddha and Ashoka: Crash Course World History #6", "Crash Course"],
  "vfe-eNq-Qyg": ["The Silk Road and Ancient Trade: Crash Course World History #9", "Crash Course"],
  "ylWORyToTo4": ["2,000 Years of Chinese History! The Mandate of Heaven and Confucius: World History #7", "Crash Course"],
  "TpcbfxtdoI8": ["Islam, the Quran, and the Five Pillars: Crash Course World History #13", "Crash Course"],
  "rP54LFFSZ1Q": ["Water and Classical Civilizations: Crash Course World History 222", "Crash Course"],
  "rjhIzemLdos": ["The Spanish Empire, Silver, & Runaway Inflation: Crash Course World History #25", "Crash Course"],
  "O3YJMaL55TM": ["Mansa Musa, one of the wealthiest people who ever lived - Jessica Smith", "TED-Ed"],
  "QV7CanyzhZg": ["The Dark Ages...How Dark Were They, Really?: Crash Course World History #14", "Crash Course"],
  "wUVvTqvjUaM": ["The rise and fall of the Mongol Empire - Anne F. Broadbridge", "TED-Ed"],
  "a6XtBLDmPA0": ["Int'l Commerce, Snorkeling Camels, and The Indian Ocean Trade: Crash Course World History #18", "Crash Course"],
  "jvnU0v6hcUo": ["Mansa Musa and Islam in Africa: Crash Course World History #16", "Crash Course"],
  "1PLBmUVYYeg": ["Disease! Crash Course World History 203", "Crash Course"],
  "UN-II_jBzzo": ["Venice and the Ottoman Empire: Crash Course World History #19", "Crash Course"],
  "fMsmCxIEQr4": ["The rise and fall of the Mughal Empire - Stephanie Honchell Smith", "TED-Ed"],
  "YYPAFqQgbqE": ["Absolute Monarchy: Crash Course European History #13", "Crash Course"],
  "1o8oIELbNxE": ["Luther and the Protestant Reformation: Crash Course World History #218", "Crash Course"],
  "nbuM0aJjVgE": ["The Mughal Empire and Historical Reputation: Crash Course World History #217", "Crash Course"],
  "NjEGncridoQ": ["Columbus, Vasco da Gama, and Zheng He - 15th Century Mariners: Crash Course World History #21", "Crash Course"],
  "GD3dgiDreGc": ["History vs. Christopher Columbus - Alex Gendler", "TED-Ed"],
  "HQPA5oNpfM4": ["The Columbian Exchange: Crash Course World History #23", "Crash Course"],
  "S72vvfBTQws": ["The Transatlantic Slave Trade: Crash Course Black American History #1", "Crash Course"],
  "3NXC4Q_4JVg": ["The Atlantic slave trade: What too few textbooks told you - Anthony Hazard", "TED-Ed"],
  "6E9WU9TGrec": ["The Black Legend, Native Americans, and Spaniards: Crash Course US History #1", "Crash Course"],
  "ZBw35Ze3bg8": ["Latin American Revolutions: Crash Course World History #31", "Crash Course"],
  "zPIhMJGWiM8": ["Capitalism and the Dutch East India Company: Crash Course World History 229", "Crash Course"],
  "NnoFj2cMRLY": ["The Enlightenment: Crash Course European History #18", "Crash Course"],
  "q7lfSjjMNU8": ["The first and last king of Haiti - Marlene Daut", "TED-Ed"],
  "KSjDe9_jZk8": ["Italian and German Unification: Crash Course European History #27", "Crash Course"],
  "zhL5DCizj5c": ["Coal, Steam, and The Industrial Revolution: Crash Course World History #32", "Crash Course"],
  "RNftCCwAol0": ["The Market Revolution: Crash Course US History #12", "Crash Course"],
  "GYAk5jCTQ3s": ["The Railroad Journey and the Industrial Revolution: Crash Course World History 214", "Crash Course"],
  "Nosq94oCl_M": ["Samurai, Daimyo, Matthew Perry, and Nationalism: Crash Course World History #34", "Crash Course"],
  "zjK7PWmRRyg": ["The Industrial Revolution: Crash Course European History #24", "Crash Course"],
  "wyzi9GNZFMU": ["Rethinking Civilization - Crash Course World History 201", "Crash Course"],
  "alJaltUmrGo": ["Imperialism: Crash Course World History #35", "Crash Course"],
  "eBA7P-zKbi8": ["Expansion and Resistance: Crash Course European History #28", "Crash Course"],
  "MN8fjAjLLpg": ["Migration: Crash Course European History #29", "Crash Course"],
  "vRyoEoyXCEU": ["What caused the fall of one of the most influential empires in history? - Mostafa Minawi", "TED-Ed"],
  "KGlmlSTn-eM": ["The Roads to World War I: Crash Course European History #32", "Crash Course"],
  "IIiDULrXaqQ": ["World War I Battlefields: Crash Course European History #33", "Crash Course"],
  "Ojo8-GhhQcA": ["Economic Depression and Dictators: Crash Course European History #37", "Crash Course"],
  "xzWL2XPBHMk": ["Post-World War I Recovery: Crash Course European History #36", "Crash Course"],
  "H-2q-QMUIgY": ["World War II, A War for Resources: Crash Course World History #220", "Crash Course"],
  "iQeDvnapdlg": ["The Holocaust,Genocides, and Mass Murder of WWII: Crash Course European History #40", "Crash Course"],
  "T_sGTspaF4Y": ["Decolonization and Nationalism Triumphant: Crash Course World History #40", "Crash Course"],
  "-rkIqtV07HE": ["Post-War Rebuilding and the Cold War: Crash Course European History #41", "Crash Course"],
  "y9HjvHZfCUI": ["USA vs USSR Fight! The Cold War: Crash Course World History #39", "Crash Course"],
  "UUCEeC4f6ts": ["Communists, Nationalists, and China's Revolutions: Crash Course World History #37", "Crash Course"],
  "DrcCTgwbsjc": ["Why was India split into two countries? - Haimanti Roy", "TED-Ed"],
  "i9p-a8YJO-o": ["How the Suez Canal changed the world - Lucia Carminati", "TED-Ed"],
  "ke4kVFycpYY": ["How did South African Apartheid happen, and how did it finally end? - Thula Simpson", "TED-Ed"],
  "aStaPgdvIdI": ["The Soviet Bloc Unwinds: Crash Course European History #46", "Crash Course"],
  "jP34f2NmVQo": ["Why Ships Crash", "NOVA"],
  "oJcmxyTltlk": ["6 Disease Breakouts That Changed the Course of History", "SciShow"],
  "OCzYdNSJF-k": ["Are we running out of clean water? - Balsher Singh Sidhu", "TED-Ed"],
  "k7dTDjRnBqU": ["Democracy, Authoritarian Capitalism, and China: Crash Course World History 230", "Crash Course"],
  "beYcZyPhgok": ["How Women Rewrote the Declaration", "WHYY"],
  "Wfxi0htBaSU": ["How a Cover Song Fueled Two Revolutions", "Sound Field"],
  "9MpVjxxpExM": ["Globalization and Trade and Poverty: Crash Course Economics #16", "Crash Course"],
  "s_iwrt7D5OA": ["Globalization II - Good or Bad?: Crash Course World History #42", "Crash Course"],
};

/** lesson, film, start and end in seconds (no end: play it all), the questions the clip answers, in the order it answers them */
const ROWS = {
  "econ-1": [
    ["1.1", "3ez10ADR_gM", 264, 414, ["People have unlimited wants. What is limited?", "How could we end all car crash deaths, and why don’t we?", "What could the country have instead of more aircraft carriers?"]],
    ["1.2", "B43YEW2FvDs", 50, 177, ["What three questions does every economy have to answer?", "In a planned economy, who controls land, labor and capital?", "In a free market, why do businesses make cars?"]],
    ["1.3", "e7S8jWh6AEs", 6, 181, ["In the desert, which is worth more: water or a diamond? Why?", "What does “utility” mean?", "What happens to the value of each extra bottle of water?"]],
    ["1.4", "3ez10ADR_gM", 454, 572, ["Colleges used to get money for each student who did what?", "What did the French government in Vietnam pay people for?", "What did the rat catchers do, and what happened to the rats?"]],
    ["1.5", "B43YEW2FvDs", 299, 421, ["Which country has a command economy, and which is close to a free market?", "What is a mixed economy?", "Where do households get the money to buy things?"]],
    ["1.6", "B43YEW2FvDs", 423, 525, ["What did Denmark and Canada add to their economies?", "What did China add to its economy, and what happened?", "Safety rules make cars cost more. What do we get for it?"]],
    ["1.7", "13JOGWzY8kE", 272, 396, ["The TV factory pollutes a river. Who pays for that?", "How does your education help other people?", "What can the government do about the factory, and about schools?"]],
    ["1.8", "UHiUYj5EA0w", 322, 450, ["What is human capital?", "What do economists mean by “technology”?", "What changed in about 1995 that made computers more useful?"]],
    ["1.9", "NI9TLDIPVcs", 57, 185, ["What did Adam Smith say made countries wealthy?", "Why do workers make more pizza when each has one job?", "What would you have to do to make a pizza all by yourself?"]],
    ["1.10", "NI9TLDIPVcs", 228, 320, ["If the United States makes 500 planes a day, how many shoes can it make?", "Why can’t it make 500 planes and 1,000 tons of shoes?", "What does a point inside the curve mean?"]],
  ],
  "econ-2": [
    ["2.1", "a9NRBY96R0U", 16, 87, ["How much money can community college save you?", "Why is it a good choice if you aren’t sure what you want to do?", "What classes can you get out of the way there?"]],
    ["2.2", "L6cjyTaExCQ", 23, 154, ["What is a direct cost? Give one example.", "What is an indirect cost? Give one example.", "Who usually pays more for the extras, students on campus or off campus?"]],
    ["2.3", "L6cjyTaExCQ", 296, 378, ["Do you have to pay back a scholarship?", "What is the difference between need-based and merit-based?", "Will one kind of aid usually cover everything?"]],
    ["2.4", "L6cjyTaExCQ", 227, 288, ["Who pays the interest on a subsidized loan while you’re in school?", "What happens to the interest on an unsubsidized loan?", "Name one reason to be careful with a private loan."]],
    ["2.5", "L6cjyTaExCQ", 157, 227, ["Do you have to pay back a federal grant?", "What is federal work study?", "How often do you have to fill out the FAFSA?"]],
    ["2.6", "9EHnyCM-5ok", 276, 475, ["Name two things in the bike company’s offer besides pay.", "What does the tech start-up offer that the bike company doesn’t?", "What could make the start-up’s offer worse than it looks?"]],
    ["2.7", "HQbEU5Vqsk4", 10, 169, ["In the first years of a mortgage, what are you mostly paying?", "How do you find the price-to-rent ratio?", "Kira decides to rent. Give one reason."]],
    ["2.8", "TtJXl6pk0Z4", 56, 212, ["How much value does a new car lose in five years?", "How old should a car be when you buy it? Why?", "If you can’t save $300 a month, what should you not do?"]],
    ["2.9", "Fu1C-oBdsMM", 1, 183, ["Tattoos “shout.” What does the speaker mean?", "What are your “electronic tattoos”?", "What can a stranger do with one photo of your face?"]],
    ["2.10", "MA0vDPrRhJc", 137, 299, ["Which major pays for itself the fastest, and how long does it take?", "How long does a psychology major take?", "Why can law school be a risky choice?"]],
  ],
  "econ-3": [
    ["3.1", "y_4zOX9Pw0Q", 81, 140, ["What can Ifrah now take off when she figures her income tax?", "How much does Ifrah save in a year?", "Emmanuel earns about the same. Why does he save nothing?"]],
    ["3.2", "ujdN7uK5kDk", 85, 135, ["When do you fill out a W-4?", "Name one thing the W-4 asks you.", "What happens to your paycheck if you claim fewer exemptions?"]],
    ["3.3", "7Qtr_vA3Prw", 313, 399, ["In a progressive tax, who pays a bigger share?", "Do you pay your top rate on all of your income?", "The extra $100 is taxed at 25%. What about the rest?"]],
    ["3.4", "VaD1pjVOuJc", 59, 184, ["What does a W-2 tell you?", "Who gets a 1099 for their work?", "What is a 1098-T for?"]],
    ["3.5", "ujdN7uK5kDk", 136, 171, ["What does your boss use the W-4 for?", "Why do you pay tax all year long?", "Why would you get a tax refund?"]],
    ["3.6", "sVKQn2I4HDM", 58, 202, ["The film says money is like soldiers. What is the general’s job?", "What goes in “essentials”? Name two.", "What goes in “discretionary”? Name one."]],
    ["3.7", "Nd8ztl2uvzo", 65, 191, ["What does it mean to overdraft your account?", "About how much is one overdraft fee?", "What should you do first if you get a fee?"]],
    ["3.8", "UlvdEvO63co", 22, 104, ["With a credit card, whose money are you spending?", "What happens if you don’t pay the whole bill?", "With a debit card, where does the money come from?"]],
    ["3.9", "1BSFyrxzZ4s", 38, 108, ["Does a billionaire have a billion dollars in cash?", "How do you find net worth?", "What counts as an asset? Name two."]],
    ["3.10", "7Qtr_vA3Prw", 255, 335, ["With a regressive tax, everybody pays the same. Who feels it more?", "Why do some places not tax food and medicine?", "Two drivers pay the same license fee. Why is it harder on one?"]],
  ],
  "econ-4": [
    ["4.1", "Dugn51K_6WA", 21, 178, ["In a world with no money, why is it hard for a dentist to buy a car?", "What three jobs does money do?", "Name two odd things that people have used as money."]],
    ["4.2", "CxHarNKW7Go", 239, 355, ["Name one reason some people still like cash.", "What happened in Puerto Rico after the hurricane?", "Why do people spend less when they use cash?"]],
    ["4.3", "Dugn51K_6WA", 358, 406, ["What do lenders want, and what do borrowers need?", "What does a bank do with the money you deposit?", "What do borrowers pay that makes it worth it?"]],
    ["4.4", "p7HKvqRI_Bo", 56, 203, ["What is an IPO?", "If more people want a stock, what happens to its price?", "Name one thing that can make a stock’s price fall."]],
    ["4.5", "CMQLdJa64Wk", 103, 259, ["What do active investors think they can do?", "What does the S&P 500 measure?", "What do passive investors buy, and how long do they keep it?"]],
    ["4.6", "249Gc7FDWRI", 110, 247, ["Since 1928, how much has the S&P 500 grown in an average year?", "What does it mean to diversify?", "In 2008, who got their money back?"]],
    ["4.7", "lfNYafIYcKw", 100, 257, ["How much does Paula’s lender charge for every $100?", "Paula can’t pay. What does the lender let her do?", "Why might lenders not check if people can pay?"]],
    ["4.8", "ozbGWLtZdoY", 93, 231, ["What counts the most in your credit score?", "Your card limit is $1,000. About how much should you owe at most?", "Why can a credit card help you if you get one early?"]],
    ["4.9", "VrOB35_7QCE", 13, 177, ["Why do lenders turn down somebody with no credit?", "How does a secured card work?", "What two things does the bank watch?"]],
    ["4.10", "PvEUj_mRfIo", 97, 279, ["With the avalanche, which debt do you pay first?", "With the snowball, which debt do you pay first?", "Why does the snowball work better for many people?"]],
  ],
  "econ-5": [
    ["5.1", "l4jZGA-Vdt4", 85, 269, ["What did Alonzo Herndon have when he left home at 20?", "Who were the customers at the Crystal Palace, and who couldn’t use the front door?", "Name two other ways he made money."]],
    ["5.2", "AgBhy8iXjpI", 111, 256, ["What is life insurance for?", "How long does term life last?", "Why does whole life cost more?"]],
    ["5.3", "vP-lKedQ1Dg", 82, 263, ["What is a premium?", "What is a deductible?", "How is a copay different from coinsurance?"]],
    ["5.4", "x0mTQjshRUo", 79, 246, ["If you raise your deductible, what happens to your premium?", "What does liability-only insurance pay for?", "What class can get you a discount?"]],
    ["5.5", "x2AOJbDnoyE", 116, 236, ["What caused millions of people to lose their homes?", "What can you do on the CFPB’s website?", "What did Wells Fargo workers do without asking?"]],
    ["5.6", "jZBDwAzwWnU", 125, 281, ["In most sales, who knows more about the item?", "Why did horse buyers look at a horse’s teeth?", "How do sellers get fake good reviews?"]],
    ["5.7", "qNS77ruuSWg", 71, 206, ["What is drip pricing?", "In the ticket test, which group spent more?", "Why don’t honest sellers just show the full price?"]],
    ["5.8", "_GzE99AmAQU", 73, 149, ["What is the most common way that hackers get in?", "How does a phishing email work?", "“It’s Susan from IT.” What does the caller want?"]],
    ["5.9", "00M-hiXwCek", 0, null, ["What did Thomas find on his credit card statement?", "Who did he call first, and what website did he go to?", "What did his recovery plan tell him to do?"]],
    ["5.10", "SBGfHk91Vrk", 41, 199, ["How do members of a pyramid scheme make money?", "Why do most people end up losing?", "How is a real sales company supposed to be different?"]],
  ],
  "econ-6": [
    ["6.1", "3midaQqm7NM", 129, 268, ["What does “utility” mean to an economist?", "The best ride is free. What does it cost Stan?", "Why might the park charge Stan less for his third ride?"]],
    ["6.2", "g9aDizJpd_s", 98, 255, ["Farmers grow too many strawberries. What happens to the price?", "When you spend a dollar, what does it tell a business?", "Price goes up. What do buyers do, and what do farmers do?"]],
    ["6.3", "g9aDizJpd_s", 255, 310, ["At $10, what do farmers want and what do buyers want?", "At $1, what is the problem?", "What is the equilibrium price?"]],
    ["6.4", "g9aDizJpd_s", 307, 350, ["In winter, does supply change or does demand change?", "Which way does the supply curve move?", "What are the only four things that can happen in a market?"]],
    ["6.5", "g9aDizJpd_s", 395, 437, ["In 2014, why did people buy less gas?", "Why was there more gas to sell?", "What happened to the price?"]],
    ["6.6", "3midaQqm7NM", 483, 629, ["Gas prices go up. Why do people still buy it?", "Why do people stop buying pizza when its price goes up?", "Which is elastic: gas, insulin or pizza?"]],
    ["6.7", "TyGoMtXLLBU", 90, 202, ["Who gets a real benefit from rent control?", "What does a sharp rise in price usually tell us?", "Why do most economists oppose price controls?"]],
    ["6.8", "1-xiSOvgNvw", 123, 195, ["What is a sole proprietorship? Give one example.", "If the business is sued, what could the owner lose?", "Why is it hard for this owner to raise money?"]],
    ["6.9", "PCcVODWm-oY", 17, 102, ["Why can’t one strawberry farmer charge $10?", "Why can a monopoly control its price?", "McDonald’s and Burger King are alike. Why can’t they raise prices a lot?"]],
    ["6.10", "Sb_-wfmJnHA", 52, 214, ["Why did so many food trucks open so fast?", "How could one owner get a monopoly on street food?", "What is an oligopoly?"]],
  ],
  "econ-7": [
    ["7.1", "d8uTB5XorBw", 138, 297, ["Every government has three economic goals. What are they?", "Why doesn’t a used car count in GDP?", "How long does GDP have to fall to be called a recession?"]],
    ["7.2", "d8uTB5XorBw", 370, 593, ["Somebody gives up looking for a job. Are they still unemployed?", "Which kind of unemployment comes from a recession?", "Why are falling prices bad for the economy?"]],
    ["7.3", "d8uTB5XorBw", 603, 708, ["The economy is a car. What happens if it goes too fast for too long?", "What is a contraction?", "What are the four cylinders of the engine?"]],
    ["7.4", "XNu5ppFZbHo", 73, 207, ["Who decides how much money there is?", "Why not just print money and make everybody rich?", "What do people do with money when prices keep falling?"]],
    ["7.5", "1dq7mMort9o", 245, 348, ["How do banks use the money people deposit?", "The Fed lowers the rate it charges banks. What happens?", "What happens when the Fed buys bonds from a bank?"]],
    ["7.6", "3sUCSGVYzI0", 20, 144, ["What is a deficit?", "Cliffordonia was short $100, then $200. What is its debt?", "Why is $200 easier for an adult to owe than $100 for a child?"]],
    ["7.7", "NI9TLDIPVcs", 320, 464, ["Who is better at making both planes and shoes?", "How many tons of shoes does one plane cost each country?", "So what should each country make?"]],
    ["7.8", "GkxFr_mDrzU", 81, 174, ["Who pays a tariff?", "What is a tariff supposed to get Americans to do?", "What happened when Congress raised tariffs in the Great Depression?"]],
    ["7.9", "WUnjOWPweb8", 48, 215, ["Why did bigger ships need a deeper river?", "What happened in Panama that changed everything?", "How many more containers can a ship carry with five more feet of water?"]],
    ["7.10", "geoe-6NBy10", 327, 417, ["It’s 15 pesos to a dollar. How much is a 60-peso sunscreen?", "Now it’s 20 pesos to a dollar. Did the dollar get stronger or weaker?", "When the dollar is strong, who finds it harder to sell?"]],
  ],
  "apwh-0": [
    ["0.1", "sohXPx_XZ6Y", 252, 323, ["What was writing first used for?", "Could everybody read and write? What did that do?", "What do historians have once there is writing?"]],
    ["0.2", "3PszVWZNWVA", 123, 204, ["What did new people in the empire used to learn?", "Why did Rome hire Germanic soldiers?", "Who were those soldiers loyal to?"]],
    ["0.3", "8Nn5uqE3C9w", 578, 655, ["What did Ashoka see that changed him?", "What did he build for the Buddha?", "Name one way his pillars told people to behave."]],
    ["0.4", "vfe-eNq-Qyg", 103, 188, ["Did most traders travel the whole road?", "Which country kept the secret of how to make silk?", "Why did rich people want silk?"]],
  ],
  "apwh-1": [
    ["1.1", "ylWORyToTo4", 394, 496, ["Where did Confucius say to look for a good example?", "Which relationship did he say matters most?", "How does a father earn respect?"]],
    ["1.2", "TpcbfxtdoI8", 455, 558, ["What did the community need after Muhammad died?", "Who do Sunnis say was the right first caliph, and who do Shi’a say?", "Name one thing Uthman did."]],
    ["1.3", "rP54LFFSZ1Q", 393, 541, ["What is Angkor Wat?", "Name two ideas about what the pools were for.", "Who were most of the people there?"]],
    ["1.4", "rjhIzemLdos", 44, 120, ["What was the job of the priests?", "What did the Aztecs take from people they conquered?", "How was Tenochtitlan like Venice?"]],
    ["1.5", "O3YJMaL55TM", 37, 169, ["Mali was rich in two things. What were they?", "Where was Mansa Musa going in 1324?", "What may his spending have done to prices?"]],
    ["1.6", "QV7CanyzhZg", 120, 202, ["What did vassals promise their lords?", "What did peasants give, and what did they get?", "Could a peasant work their way up to being a lord?"]],
    ["1.7", "rjhIzemLdos", 171, 221, ["The Inca had no written language. How did they keep records?", "What did conquered people have to learn?", "What was the mit’a?"]],
  ],
  "apwh-2": [
    ["2.1", "vfe-eNq-Qyg", 251, 325, ["Why did caravan towns get so rich?", "What did the Roman senate try to ban, and did it work?", "Who could now get rich without being a king or a lord?"]],
    ["2.2", "wUVvTqvjUaM", 103, 278, ["How did the Mongols rule the places they conquered?", "What did they do with artists, scholars and engineers?", "What helped trade grow along the Silk Road?"]],
    ["2.3", "a6XtBLDmPA0", 139, 218, ["What are the monsoons?", "How did sailors use them to get to India and back to Africa?", "Why did winds like that make goods cheaper?"]],
    ["2.4", "jvnU0v6hcUo", 213, 306, ["What did the Berbers trade for West Africa’s gold?", "Who became Muslim first in Mali, and who came next?", "Why might a king want to become Muslim?"]],
    ["2.5", "vfe-eNq-Qyg", 393, 496, ["Where was Buddhism fading, and where did it grow?", "How did Mahayana Buddhists see the Buddha differently?", "Why did merchants give money to monasteries?"]],
    ["2.6", "1PLBmUVYYeg", 381, 494, ["Where does the film say the plague had its greatest effects?", "What did workers ask for after the plague?", "Why might they have been able to get it?"]],
    ["2.7", "jvnU0v6hcUo", 404, 542, ["Was the Swahili coast one kingdom?", "What three things tied the cities together?", "Name two things they sold."]],
  ],
  "apwh-3": [
    ["3.1a", "UN-II_jBzzo", 287, 355, ["Which sultan pushed into the Balkans?", "Which sultan made the empire its biggest?", "Why was Ottoman land worth so much?"]],
    ["3.1b", "fMsmCxIEQr4", 6, 128, ["What scared the sultan’s war elephants?", "Why did Babur turn to India?", "How did Akbar help peasants, and what did he get back?"]],
    ["3.2a", "UN-II_jBzzo", 355, 422, ["Why are noble families a problem for a king?", "What was the devshirme?", "What two jobs could the boys end up in?"]],
    ["3.2b", "YYPAFqQgbqE", 363, 463, ["What was Versailles before it was a palace?", "How did Louis XIV keep his nobles busy?", "Why was he called the Sun King?"]],
    ["3.3a", "1o8oIELbNxE", 254, 412, ["What did an indulgence promise?", "How did Luther answer in 1517?", "Why did his ideas spread when other critics’ ideas had not?"]],
    ["3.3b", "nbuM0aJjVgE", 223, 305, ["What tax did Akbar end?", "What did he give to people who weren’t Muslim in 1580?", "What happened in the building he had made?"]],
    ["3.4", "nbuM0aJjVgE", 140, 222, ["Were most people in the empire Muslim?", "Who were the zamindars?", "Why did emperors put up big buildings?"]],
  ],
  "apwh-4": [
    ["4.1", "NjEGncridoQ", 249, 375, ["What two things was Prince Henry looking for?", "What three words did da Gama say he came for?", "What was a cartaz?"]],
    ["4.2", "GD3dgiDreGc", 77, 188, ["Did educated people think the world was flat?", "Who reached North America almost 500 years before Columbus?", "What did Columbus write about the first people he met?"]],
    ["4.3", "HQPA5oNpfM4", 113, 191, ["What killed most Native Americans?", "How did disease help Pizarro?", "Why did people starve?"]],
    ["4.4", "S72vvfBTQws", 236, 296, ["Who were many of the people sold to Europeans?", "Who sold them?", "How was slavery in the Americas different?"]],
    ["4.5a", "rjhIzemLdos", 273, 351, ["How many men had to work in the silver mines?", "What made the work so deadly?", "What did all that silver do to Spain’s money?"]],
    ["4.5b", "3NXC4Q_4JVg", 106, 271, ["Why did African kings sell people?", "What did their neighbors need to protect themselves, and how did they pay for it?", "What happened to those kingdoms when the trade ended?"]],
    ["4.6", "6E9WU9TGrec", 412, 484, ["What happened to the number of Pueblo people between 1600 and 1680?", "What were the friars trying to wipe out?", "After the uprising, what did the Spanish change?"]],
    ["4.7", "ZBw35Ze3bg8", 129, 213, ["Who were the peninsulares, and who were the creoles?", "What were casta paintings trying to do?", "How does the film show that the labels weren’t really fixed?"]],
    ["4.8", "zPIhMJGWiM8", 248, 347, ["What could this company do that most companies can’t?", "Why couldn’t its directors really control it?", "How was its money different from other companies’ money?"]],
  ],
  "apwh-5": [
    ["5.1", "NnoFj2cMRLY", 518, 603, ["Who was the main editor of the big book, and what did he say to examine?", "What did the book have besides ideas?", "What did deists believe about God?"]],
    ["5.2a", "q7lfSjjMNU8", 41, 149, ["What happened in Saint-Domingue in 1791?", "What did Napoleon want to bring back?", "What two things made the French soldiers leave?"]],
    ["5.2b", "KSjDe9_jZk8", 169, 276, ["Who was Cavour’s ally against Austria?", "Who sailed to Sicily with Garibaldi?", "What is realpolitik?"]],
    ["5.3", "zhL5DCizj5c", 421, 540, ["Why was coal cheap in England?", "What were steam engines first used for?", "British workers were paid a lot. Why did that lead to machines?"]],
    ["5.4", "RNftCCwAol0", 397, 517, ["Before factories, where did most people work?", "On a farm, the sun told you when to work. What told you in a factory?", "Why did factories like to hire women?"]],
    ["5.5", "GYAk5jCTQ3s", 128, 222, ["How did railroads change the land?", "Was it the same time in every English town before railroads?", "What did the railroads do about it?"]],
    ["5.6", "Nosq94oCl_M", 437, 560, ["What made Japan sign unfair treaties?", "Who did the rebels bring back in 1868, and did he have much real power?", "What did all Japanese men have to do from 1873?"]],
    ["5.7", "p7HKvqRI_Bo", 6, 121, ["Why did the Dutch East India Company ask people for money?", "What did those people get back?", "When you buy a stock today, what do you own?"]],
    ["5.8", "zjK7PWmRRyg", 815, 876, ["Who broke machines or threatened to?", "What were people who wrecked machines called, and why?", "What did factory workers do later on?"]],
    ["5.9", "zjK7PWmRRyg", 620, 764, ["Who were the bourgeoisie, and who were the proletariat?", "How old was Ann Eggly when she started in the coal mines?", "What did people start to say a woman’s job should be?"]],
    ["5.10", "zhL5DCizj5c", 37, 140, ["Before machines, about how many people out of 100 farmed?", "In the United States today, how many?", "Name three things the film says came from the Industrial Revolution."]],
  ],
  "apwh-6": [
    ["6.1", "wyzi9GNZFMU", 21, 82, ["What does calling somebody “civilized” do for them?", "In the usual story, where do “barbarians” come from, and what makes them change?", "What does James Scott say about that story?"]],
    ["6.2", "alJaltUmrGo", 275, 387, ["What kept Europeans out of Africa for so long?", "What did quinine do?", "What two other things helped Europeans take over?"]],
    ["6.3", "eBA7P-zKbi8", 465, 511, ["Who rebelled against the British in 1857? Name two.", "What had the British taken from the Queen of Jhansi?", "What two things did the letter ask people to defend?"]],
    ["6.4", "alJaltUmrGo", 682, 759, ["What did Ismail want to do that cost so much?", "What happened when he borrowed too much?", "What did Britain do after Egyptians rose up?"]],
    ["6.5", "alJaltUmrGo", 29, 189, ["Why did Europeans have to pay China in silver?", "What did the British find that people in China would buy?", "China lost the war. Name one thing Britain got."]],
    ["6.6", "MN8fjAjLLpg", 148, 236, ["Slavery had ended. Where did plantation owners look for workers?", "What did agents lie about?", "What were many women promised, and what did they get?"]],
    ["6.7", "MN8fjAjLLpg", 620, 710, ["How was Mary Antin treated on her trip?", "What was life like in the big new city?", "What happened to Teofila, who stayed in Poland?"]],
    ["6.8", "eBA7P-zKbi8", 290, 378, ["Who were the railroads in the colonies built to help?", "Where did quinine first come from?", "How did the Dutch get enough quinine?"]],
  ],
  "apwh-7": [
    ["7.1", "vRyoEoyXCEU", 186, 329, ["Who made it harder for the empire to stay together?", "What did Sultan Abdulhamid II do to hold power?", "What did the Young Turks build their nationalism on?"]],
    ["7.2", "KGlmlSTn-eM", 678, 760, ["What did Gavrilo Princip want?", "Did the first try at killing the Archduke work?", "How did Princip get his chance?"]],
    ["7.3", "IIiDULrXaqQ", 229, 325, ["What did generals believe would win the war?", "What happened to soldiers who went “over the top”?", "What did Verdun and the Somme change?"]],
    ["7.4", "Ojo8-GhhQcA", 66, 150, ["After World War I, who lent Europe money?", "What did bankers do when the stock market dropped?", "How many Germans were out of work by 1933?"]],
    ["7.5", "xzWL2XPBHMk", 307, 395, ["Why did Germany print so much money?", "What did a potato cost in 1923?", "What did Gandhi tell people not to copy?"]],
    ["7.6", "Ojo8-GhhQcA", 743, 837, ["Name two places Hitler took before the war began.", "What did Britain and France do at Munich?", "Who else was taking land at the time?"]],
    ["7.7", "H-2q-QMUIgY", 66, 177, ["What is autarchy?", "What resource worried Germany and Japan the most?", "Where did each one plan to send farmers?"]],
    ["7.8", "iQeDvnapdlg", 222, 344, ["What was life like in the Warsaw ghetto?", "What were Jewish leaders told was happening, and what was true?", "What happened to Nazi soldiers who refused to kill?"]],
    ["7.9", "T_sGTspaF4Y", 99, 159, ["Who were the Allies fighting, and what did that say about empires?", "Why was it hard to tell colonial soldiers to go back to being ruled?", "What had the war done to Britain, France and Japan?"]],
  ],
  "apwh-8": [
    ["8.1", "-rkIqtV07HE", 44, 133, ["Who were the three leaders at Yalta?", "What did the United States want from the Soviets?", "What was divided into four parts?"]],
    ["8.2", "y9HjvHZfCUI", 274, 349, ["What was containment?", "What did the Marshall Plan pay for?", "What does MAD stand for?"]],
    ["8.3", "y9HjvHZfCUI", 350, 436, ["Name two places where the Cold War turned into real fighting.", "Who did the United States help in Afghanistan?", "Did the United States always support good governments?"]],
    ["8.4", "UUCEeC4f6ts", 489, 583, ["Whose plan did China copy at first?", "What did Mao tell people to build in their backyards?", "Why did 20 million people die?"]],
    ["8.5", "DrcCTgwbsjc", 125, 254, ["What did Gandhi and Nehru want, and what did Jinnah want?", "How long did the committee take to draw the border?", "When did people find out where the border was?"]],
    ["8.6", "i9p-a8YJO-o", 220, 301, ["What did the canal do for trade?", "Why did Egypt sell its stock in 1875?", "Who took the canal back for Egypt, and in what year?"]],
    ["8.7", "ke4kVFycpYY", 184, 291, ["At first, how did the three groups fight apartheid?", "What did police do to protesters in March 1960?", "What did Mandela help start in 1961?"]],
    ["8.8", "aStaPgdvIdI", 578, 656, ["What happened in Poland’s elections in 1989?", "What did Gorbachev decide not to do?", "What did the crowd chant on November 9 at the Berlin Wall?"]],
    ["8.9", "T_sGTspaF4Y", 561, 678, ["Who drew the borders of the new countries?", "How many college graduates did the Congo have in 1960?", "Why didn’t people trust their old local rulers?"]],
  ],
  "apwh-9": [
    ["9.1", "jP34f2NmVQo", 731, 858, ["How was cargo moved before the container?", "Who came up with the container, and what was his job?", "Why does it help that the boxes are all standard sizes?"]],
    ["9.2", "oJcmxyTltlk", 161, 258, ["How did smallpox spread?", "Why did it kill so many Native Americans?", "What was safer than catching smallpox, and led to the end of it?"]],
    ["9.3", "OCzYdNSJF-k", 123, 221, ["How many of Earth’s 37 big underground reservoirs are running dry?", "How much water does one person really use in a day?", "What uses 92% of our water?"]],
    ["9.4", "k7dTDjRnBqU", 361, 436, ["Name one problem that came with China’s growth.", "Which country did Deng Xiaoping want to copy?", "How does the Communist Party keep control of big companies?"]],
    ["9.5", "beYcZyPhgok", 265, 378, ["What famous document did the women model theirs on?", "What did Susan B. Anthony do on July 4, 1876?", "What did Eleanor Roosevelt help write?"]],
    ["9.6", "Wfxi0htBaSU", 67, 187, ["What was apartheid?", "Makeba said her songs weren’t politics. What did she say they were?", "How did the government punish her?"]],
    ["9.7", "9MpVjxxpExM", 294, 367, ["What do opponents of globalization call outsourcing?", "What do some of them want for foreign workers?", "Why do companies shop for the “List of Goods” with care?"]],
    ["9.8", "-rkIqtV07HE", 133, 211, ["What did the United Nations replace?", "What can the UN do that the League couldn’t?", "What keeps the UN from doing more?"]],
    ["9.9", "s_iwrt7D5OA", 693, 770, ["What do critics of globalization point out?", "What does the film say is new?", "Who makes history?"]],
  ],
};

/** Where the film stands on the slide, in the slide's own 1920 x 1080. */
export const FRAME = { x: 80, y: 196, w: 1060, h: 596 };
/** @param {number} s */
export const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** @param {number} s */
export const long = (s) => { const m = Math.floor(s / 60), r = s % 60; return [m && `${m} minute${m > 1 ? "s" : ""}`, r && `${r} seconds`].filter(Boolean).join(" "); };

/** @typedef {{ lesson: string, id: string, start: number, end: number | null, ask: string[], title: string, by: string, url: string }} Clip */
/** The clips of one unit, in the order of its lessons. @param {string} unit @returns {Clip[]} */
export const clipsOf = (unit) => (ROWS[/** @type {keyof typeof ROWS} */ (unit)] ?? []).map((r) => {
  const [lesson, id, start, end, ask] = /** @type {[string, string, number, number | null, string[]]} */ (r), [title, by] = FILMS[/** @type {keyof typeof FILMS} */ (id)];
  return { lesson, id, start, end, ask, title, by, url: `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ""}` };
});
export const CLIP_UNITS = Object.keys(ROWS);

/** YouTube's own player, which starts and stops at the clip's times. @param {Clip} c */
export const playerOf = (c) => `https://www.youtube-nocookie.com/embed/${c.id}?start=${c.start}${c.end ? `&end=${c.end}` : ""}&autoplay=1&rel=0&playsinline=1`;

/**
 * A Google Apps Script that a teacher pastes into their own copy of the slides. It finds each "Watch and Listen" slide by its first question
 * and lays the YouTube film over the dark box, with the start and end set. Running it twice adds nothing twice.
 * @param {string} unit
 */
export function scriptOf(unit) {
  const rows = clipsOf(unit).map((c) => `  [${JSON.stringify(c.ask[0])}, "${c.id}", ${c.start}, ${c.end}],`).join("\n");
  return `// Puts the videos on the "Watch and Listen" slides of this unit.
var CLIPS = [
${rows}
];
function addVideos() {
  var plain = function (t) { return t.toLowerCase().replace(/[^a-z0-9]/g, ""); };
  var id = SlidesApp.getActivePresentation().getId(), deck = Slides.Presentations.get(id);
  var wide = deck.pageSize.width.magnitude, tall = deck.pageSize.height.magnitude, unit = deck.pageSize.width.unit;
  var requests = [], found = 0, had = 0;
  deck.slides.forEach(function (slide, n) {
    var parts = slide.pageElements || [], words = plain(parts.map(function (p) {
      return ((p.shape && p.shape.text && p.shape.text.textElements) || []).map(function (e) { return e.textRun ? e.textRun.content : ""; }).join("");
    }).join(" "));
    var clip = CLIPS.filter(function (c) { return words.indexOf("listenfor") >= 0 && words.indexOf(plain(c[0])) >= 0; })[0];
    if (!clip) return;
    if (parts.some(function (p) { return p.video; })) { had++; return; }
    var name = "watch_" + n + "_" + Date.now(), set = { start: clip[2] }, fields = "start";
    if (clip[3]) { set.end = clip[3]; fields += ",end"; }
    requests.push({ createVideo: { objectId: name, source: "YOUTUBE", id: clip[1], elementProperties: { pageObjectId: slide.objectId,
      size: { width: { magnitude: wide * ${FRAME.w} / 1920, unit: unit }, height: { magnitude: tall * ${FRAME.h} / 1080, unit: unit } },
      transform: { scaleX: 1, scaleY: 1, translateX: wide * ${FRAME.x} / 1920, translateY: tall * ${FRAME.y} / 1080, unit: unit } } } });
    requests.push({ updateVideoProperties: { objectId: name, videoProperties: set, fields: fields } });
    found++;
  });
  if (requests.length) Slides.Presentations.batchUpdate({ requests: requests }, id);
  Logger.log(found + " videos added, " + had + " were already there.");
}
`;
}
