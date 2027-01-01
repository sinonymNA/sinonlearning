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

/** lesson, film, start and end in seconds (no end: play it all), what to listen for */
const ROWS = {
  "econ-1": [
    ["1.1", "3ez10ADR_gM", 264, 414, "What did the country give up to build one aircraft carrier?"],
    ["1.2", "B43YEW2FvDs", 50, 177, "What three questions does every economy have to answer?"],
    ["1.3", "e7S8jWh6AEs", 6, 181, "Why is the first bottle of water worth more to you than the fifth?"],
    ["1.4", "3ez10ADR_gM", 454, 572, "Why did paying people for rat tails bring more rats?"],
    ["1.5", "B43YEW2FvDs", 299, 421, "Where would you put North Korea, New Zealand and the United States on a line from command to market?"],
    ["1.6", "B43YEW2FvDs", 423, 525, "Which goal does each side care about more: freedom, fairness or security?"],
    ["1.7", "13JOGWzY8kE", 272, 396, "Who pays when a factory pollutes a river: the factory, its customers or the people downstream?"],
    ["1.8", "UHiUYj5EA0w", 322, 450, "What made computers so much more useful after about 1995?"],
    ["1.9", "NI9TLDIPVcs", 57, 185, "How many different workers does it take to make one pizza?"],
    ["1.10", "NI9TLDIPVcs", 228, 320, "What does a point inside the curve tell you?"],
  ],
  "econ-2": [
    ["2.1", "a9NRBY96R0U", 16, 87, "Name two ways to pay less for the same college credits."],
    ["2.2", "L6cjyTaExCQ", 23, 154, "What is the difference between a direct cost and an indirect cost?"],
    ["2.3", "L6cjyTaExCQ", 296, 378, "What is the difference between need-based and merit-based money?"],
    ["2.4", "L6cjyTaExCQ", 227, 288, "Who pays the interest on a subsidized loan while you are in school?"],
    ["2.5", "L6cjyTaExCQ", 157, 227, "What does one form, the FAFSA, open the door to?"],
    ["2.6", "9EHnyCM-5ok", 276, 475, "Which offer would you take, and what changed your mind?"],
    ["2.7", "HQbEU5Vqsk4", 10, 169, "What three things should you check before you decide to buy?"],
    ["2.8", "TtJXl6pk0Z4", 56, 212, "Why is a new car a triple threat to your money?"],
    ["2.9", "Fu1C-oBdsMM", 1, 183, "How is an online post like a tattoo?"],
    ["2.10", "MA0vDPrRhJc", 137, 299, "Why do some majors pay for themselves years sooner than others?"],
  ],
  "econ-3": [
    ["3.1", "y_4zOX9Pw0Q", 81, 140, "Two people earn about the same. Why does one get a tax break and the other does not?"],
    ["3.2", "ujdN7uK5kDk", 85, 135, "Which form tells your boss how much tax to hold back?"],
    ["3.3", "7Qtr_vA3Prw", 313, 399, "If you move into a higher bracket, does all of your money get taxed more?"],
    ["3.4", "VaD1pjVOuJc", 59, 184, "Which papers do you need before you can start a tax return?"],
    ["3.5", "ujdN7uK5kDk", 136, 171, "Is a tax refund a gift, or your own money coming back?"],
    ["3.6", "sVKQn2I4HDM", 58, 202, "What are the five groups of spending, and which one comes first?"],
    ["3.7", "Nd8ztl2uvzo", 65, 191, "What does it cost to spend one dollar more than you have?"],
    ["3.8", "UlvdEvO63co", 22, 104, "With a debit card, whose money are you spending, and when does it leave your account?"],
    ["3.9", "1BSFyrxzZ4s", 38, 108, "Somebody has a billion dollars of stock and a billion dollars of debt. What is their net worth?"],
    ["3.10", "7Qtr_vA3Prw", 255, 335, "Two drivers pay the same license fee. Why is that called regressive?"],
  ],
  "econ-4": [
    ["4.1", "Dugn51K_6WA", 21, 178, "What three jobs does money do?"],
    ["4.2", "CxHarNKW7Go", 239, 355, "Why do some people still want to pay with cash?"],
    ["4.3", "Dugn51K_6WA", 358, 406, "Why does a bank pay you to leave your money there?"],
    ["4.4", "p7HKvqRI_Bo", 56, 203, "Why does a share’s price go up or down?"],
    ["4.5", "CMQLdJa64Wk", 103, 259, "Why do so many people buy a little of everything instead of picking winners?"],
    ["4.6", "249Gc7FDWRI", 110, 247, "How is owning shares in 500 companies different from a bet at a casino?"],
    ["4.7", "lfNYafIYcKw", 100, 257, "How much does Paula pay in the end for a small loan?"],
    ["4.8", "ozbGWLtZdoY", 93, 231, "Which two things matter most to your score?"],
    ["4.9", "VrOB35_7QCE", 13, 177, "How can somebody with no credit history prove they will pay?"],
    ["4.10", "PvEUj_mRfIo", 97, 279, "Which plan costs less, and which one do people finish?"],
  ],
  "econ-5": [
    ["5.1", "l4jZGA-Vdt4", 85, 269, "What did Alonzo Herndon own that kept making money without him?"],
    ["5.2", "AgBhy8iXjpI", 111, 256, "What does term insurance do, and what does whole life add to it?"],
    ["5.3", "vP-lKedQ1Dg", 82, 263, "Put these in order: premium, deductible, copay, coinsurance."],
    ["5.4", "x0mTQjshRUo", 79, 246, "Name two things about you that raise or lower your rate."],
    ["5.5", "x2AOJbDnoyE", 116, 236, "What could a person do with this agency that they could not do alone?"],
    ["5.6", "jZBDwAzwWnU", 125, 281, "What does the seller know that you do not?"],
    ["5.7", "qNS77ruuSWg", 71, 206, "Why does a store show you the fee at the very end?"],
    ["5.8", "_GzE99AmAQU", 73, 149, "How does a thief get you to hand over your own password?"],
    ["5.9", "00M-hiXwCek", 0, null, "What should you do first when somebody uses your name?"],
    ["5.10", "SBGfHk91Vrk", 41, 199, "Why do most of the people in a pyramid always lose?"],
  ],
  "econ-6": [
    ["6.1", "3midaQqm7NM", 129, 268, "Why would Stan pay less for his third ride than for his first?"],
    ["6.2", "g9aDizJpd_s", 98, 255, "What does a higher price tell a strawberry farmer to do?"],
    ["6.3", "g9aDizJpd_s", 255, 310, "What happens at ten dollars, and what happens at one dollar?"],
    ["6.4", "g9aDizJpd_s", 307, 350, "What does winter do to strawberries: change what people want, or what farmers can grow?"],
    ["6.5", "g9aDizJpd_s", 395, 437, "Gas got cheaper in 2014. Was it demand, supply or both?"],
    ["6.6", "3midaQqm7NM", 483, 629, "Why do people keep buying gas when the price jumps, but not pizza?"],
    ["6.7", "TyGoMtXLLBU", 90, 202, "Who is helped by a price cap, and who is hurt?"],
    ["6.8", "1-xiSOvgNvw", 123, 195, "If the business gets sued, can the owner lose their own car?"],
    ["6.9", "PCcVODWm-oY", 17, 102, "Why can one strawberry farmer not charge ten dollars?"],
    ["6.10", "Sb_-wfmJnHA", 52, 214, "How did one food truck get rid of all the others?"],
  ],
  "econ-7": [
    ["7.1", "d8uTB5XorBw", 138, 297, "Which of these counts in GDP: a new car, a used car, a share of stock?"],
    ["7.2", "d8uTB5XorBw", 370, 593, "Who is out of work but not counted as unemployed?"],
    ["7.3", "d8uTB5XorBw", 603, 708, "If the economy is a car, what are its four cylinders?"],
    ["7.4", "XNu5ppFZbHo", 73, 207, "Why does Congress not decide how much money there is?"],
    ["7.5", "1dq7mMort9o", 245, 348, "How does buying bonds put more money into banks?"],
    ["7.6", "3sUCSGVYzI0", 20, 144, "What is the difference between a deficit and a debt?"],
    ["7.7", "NI9TLDIPVcs", 320, 464, "The United States is better at making both. Why should it still trade?"],
    ["7.8", "GkxFr_mDrzU", 81, 174, "Who actually pays a tariff to the government?"],
    ["7.9", "WUnjOWPweb8", 48, 215, "Why did Savannah have to dig its river deeper?"],
    ["7.10", "geoe-6NBy10", 327, 417, "If the dollar gets stronger, who is happy: the tourist or the farmer who sells abroad?"],
  ],
  "apwh-0": [
    ["0.1", "sohXPx_XZ6Y", 252, 323, "What changed once people could write things down?"],
    ["0.2", "3PszVWZNWVA", 123, 204, "Why did Rome’s army stop fighting for Rome?"],
    ["0.3", "8Nn5uqE3C9w", 578, 655, "What made Ashoka sorry, and what did he put up all over his empire?"],
    ["0.4", "vfe-eNq-Qyg", 103, 188, "Which goods came from China, and which came from India?"],
  ],
  "apwh-1": [
    ["1.1", "ylWORyToTo4", 394, 496, "What should a ruler be like, if Confucius is right?"],
    ["1.2", "TpcbfxtdoI8", 455, 558, "What did people disagree about after Muhammad died?"],
    ["1.3", "rP54LFFSZ1Q", 393, 541, "Why would a king at Angkor build such huge pools?"],
    ["1.4", "rjhIzemLdos", 44, 120, "How did the Aztecs feed a city built on a lake?"],
    ["1.5", "O3YJMaL55TM", 37, 169, "What did Mansa Musa’s trip do to the price of gold?"],
    ["1.6", "QV7CanyzhZg", 120, 202, "What did a lord give, and what did he get back?"],
    ["1.7", "rjhIzemLdos", 171, 221, "How did the Inca get people to work for the empire without paying them?"],
  ],
  "apwh-2": [
    ["2.1", "vfe-eNq-Qyg", 251, 325, "Who got rich from the Silk Road, and how did that change who had power?"],
    ["2.2", "wUVvTqvjUaM", 103, 278, "What did the Mongols destroy, and what did they make easier?"],
    ["2.3", "a6XtBLDmPA0", 139, 218, "Why does a wind you can count on make goods cheaper?"],
    ["2.4", "jvnU0v6hcUo", 213, 306, "Who became Muslim first in West Africa: farmers, traders or kings?"],
    ["2.5", "vfe-eNq-Qyg", 393, 496, "How did Buddhism change as it traveled?"],
    ["2.6", "1PLBmUVYYeg", 381, 494, "What did the plague do to the pay of workers who lived?"],
    ["2.7", "jvnU0v6hcUo", 404, 542, "What three things did the Swahili cities share?"],
  ],
  "apwh-3": [
    ["3.1a", "UN-II_jBzzo", 287, 355, "How big did the Ottoman Empire get, and who made it that big?"],
    ["3.1b", "fMsmCxIEQr4", 6, 128, "How did Babur beat an army with elephants?"],
    ["3.2a", "UN-II_jBzzo", 355, 422, "Why would a sultan rather be served by taken boys than by nobles?"],
    ["3.2b", "YYPAFqQgbqE", 363, 463, "How did Louis XIV keep his nobles busy?"],
    ["3.3a", "1o8oIELbNxE", 254, 412, "What did Luther say about indulgences, and what spread his ideas?"],
    ["3.3b", "nbuM0aJjVgE", 223, 305, "What did Akbar stop charging people who were not Muslim?"],
    ["3.4", "nbuM0aJjVgE", 140, 222, "How did a few Mughals rule so many people?"],
  ],
  "apwh-4": [
    ["4.1", "NjEGncridoQ", 249, 375, "What did the Portuguese make other ships buy?"],
    ["4.2", "GD3dgiDreGc", 77, 188, "Each side gets a turn. Which fact is hardest to answer?"],
    ["4.3", "HQPA5oNpfM4", 113, 191, "Why did disease also bring hunger and war?"],
    ["4.4", "S72vvfBTQws", 236, 296, "Who was sold to the Europeans, and how was slavery in the Americas different?"],
    ["4.5a", "rjhIzemLdos", 273, 351, "Who dug the silver, and who got rich?"],
    ["4.5b", "3NXC4Q_4JVg", 106, 271, "What did the slave trade do to the kingdoms left behind in Africa?"],
    ["4.6", "6E9WU9TGrec", 412, 484, "What pushed the Pueblo people to rise up, and what changed afterward?"],
    ["4.7", "ZBw35Ze3bg8", 129, 213, "Why would a painter put a label on a family?"],
    ["4.8", "zPIhMJGWiM8", 248, 347, "How was this company different from a normal company?"],
  ],
  "apwh-5": [
    ["5.1", "NnoFj2cMRLY", 518, 603, "What was in the big book, and why would a king worry about it?"],
    ["5.2a", "q7lfSjjMNU8", 41, 149, "Who tried to take freedom back from Haiti, and what stopped them?"],
    ["5.2b", "KSjDe9_jZk8", 169, 276, "Cavour and Garibaldi wanted different things. Why did they work together?"],
    ["5.3", "zhL5DCizj5c", 421, 540, "What two things did Britain have that made machines worth buying?"],
    ["5.4", "RNftCCwAol0", 397, 517, "What changed for workers when the job moved from the home to the factory?"],
    ["5.5", "GYAk5jCTQ3s", 128, 222, "How could a train change what time it is?"],
    ["5.6", "Nosq94oCl_M", 437, 560, "What did Japan’s new leaders copy, and what did they do with the samurai?"],
    ["5.7", "p7HKvqRI_Bo", 6, 121, "Why would a shipping company sell slices of itself to strangers?"],
    ["5.8", "zjK7PWmRRyg", 815, 876, "What did workers try first, and what did they try next?"],
    ["5.9", "zjK7PWmRRyg", 620, 764, "What did factories change for women and for children?"],
    ["5.10", "zhL5DCizj5c", 37, 140, "Count the things you used today that did not exist before machines."],
  ],
  "apwh-6": [
    ["6.1", "wyzi9GNZFMU", 21, 82, "Who decides who is called “civilized”?"],
    ["6.2", "alJaltUmrGo", 275, 387, "What kept Europe out of Africa, and what changed?"],
    ["6.3", "eBA7P-zKbi8", 465, 511, "What did the Rani of Jhansi lose, and what did she do?"],
    ["6.4", "alJaltUmrGo", 682, 759, "How did borrowing money cost Egypt its freedom?"],
    ["6.5", "alJaltUmrGo", 29, 189, "China said no to opium. What did saying no cost?"],
    ["6.6", "MN8fjAjLLpg", 148, 236, "What were people promised, and what did they find?"],
    ["6.7", "MN8fjAjLLpg", 620, 710, "What happened to the people who stayed home?"],
    ["6.8", "eBA7P-zKbi8", 290, 378, "Which of these caused empire, and which only made it easier?"],
  ],
  "apwh-7": [
    ["7.1", "vRyoEoyXCEU", 186, 329, "What was already pulling the Ottoman Empire apart before the war?"],
    ["7.2", "KGlmlSTn-eM", 678, 760, "How many things had to go wrong for Princip to get his chance?"],
    ["7.3", "IIiDULrXaqQ", 229, 325, "Why did so many people die for so little land?"],
    ["7.4", "Ojo8-GhhQcA", 66, 150, "Why did trouble in New York put people out of work in Germany?"],
    ["7.5", "xzWL2XPBHMk", 307, 395, "What did Gandhi tell people not to copy?"],
    ["7.6", "Ojo8-GhhQcA", 743, 837, "How many lands did Hitler take before anybody fought him?"],
    ["7.7", "H-2q-QMUIgY", 66, 177, "What did Germany and Japan both not have enough of?"],
    ["7.8", "iQeDvnapdlg", 222, 344, "What did “resettlement” really mean?"],
    ["7.9", "T_sGTspaF4Y", 99, 159, "After fighting Hitler, why was it so hard for Britain and France to keep an empire?"],
  ],
  "apwh-8": [
    ["8.1", "-rkIqtV07HE", 44, 133, "What did the winners cut into four pieces?"],
    ["8.2", "y9HjvHZfCUI", 274, 349, "Why did neither side dare to shoot first?"],
    ["8.3", "y9HjvHZfCUI", 350, 436, "Where did people fight, if not in America or Russia?"],
    ["8.4", "UUCEeC4f6ts", 489, 583, "Why did a plan for more steel leave people hungry?"],
    ["8.5", "DrcCTgwbsjc", 125, 254, "How long did he have to draw the border, and what was wrong with his maps?"],
    ["8.6", "i9p-a8YJO-o", 220, 301, "Who owned the canal before 1956, and who owned it after?"],
    ["8.7", "ke4kVFycpYY", 184, 291, "Why did Mandela’s party change how it fought?"],
    ["8.8", "aStaPgdvIdI", 578, 656, "What did Gorbachev not do in 1989, and why did that matter?"],
    ["8.9", "T_sGTspaF4Y", 561, 678, "What did the empires leave behind that made starting a country hard?"],
  ],
  "apwh-9": [
    ["9.1", "jP34f2NmVQo", 731, 858, "How long did a ship take to unload before the box, and why?"],
    ["9.2", "oJcmxyTltlk", 161, 258, "What makes smallpox different from every other disease in the list?"],
    ["9.3", "OCzYdNSJF-k", 123, 221, "Who uses most of the water we take?"],
    ["9.4", "k7dTDjRnBqU", 361, 436, "What did China’s leaders let go of, and what did they keep?"],
    ["9.5", "beYcZyPhgok", 265, 378, "Whose words did these women borrow, and why?"],
    ["9.6", "Wfxi0htBaSU", 67, 187, "Why would a government be afraid of a singer?"],
    ["9.7", "9MpVjxxpExM", 294, 367, "What do people who are against globalization want to change?"],
    ["9.8", "-rkIqtV07HE", 133, 211, "What can the United Nations do, and what can it not do?"],
    ["9.9", "s_iwrt7D5OA", 693, 770, "Who makes history, if it is not only famous people?"],
  ],
};

/** Where the film stands on the slide, in the slide's own 1920 x 1080. */
export const FRAME = { x: 80, y: 196, w: 1180, h: 664 };
/** @param {number} s */
export const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** @param {number} s */
export const long = (s) => { const m = Math.floor(s / 60), r = s % 60; return [m && `${m} minute${m > 1 ? "s" : ""}`, r && `${r} seconds`].filter(Boolean).join(" "); };

/** @typedef {{ lesson: string, id: string, start: number, end: number | null, ask: string, title: string, by: string, url: string }} Clip */
/** The clips of one unit, in the order of its lessons. @param {string} unit @returns {Clip[]} */
export const clipsOf = (unit) => (ROWS[/** @type {keyof typeof ROWS} */ (unit)] ?? []).map((r) => {
  const [lesson, id, start, end, ask] = /** @type {[string, string, number, number | null, string]} */ (r), [title, by] = FILMS[/** @type {keyof typeof FILMS} */ (id)];
  return { lesson, id, start, end, ask, title, by, url: `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ""}` };
});
export const CLIP_UNITS = Object.keys(ROWS);

/** YouTube's own player, which starts and stops at the clip's times. @param {Clip} c */
export const playerOf = (c) => `https://www.youtube-nocookie.com/embed/${c.id}?start=${c.start}${c.end ? `&end=${c.end}` : ""}&autoplay=1&rel=0&playsinline=1`;

/**
 * A Google Apps Script that a teacher pastes into their own copy of the slides. It finds each "Watch and Listen" slide by its question
 * and lays the YouTube film over the dark box, with the start and end set. Running it twice adds nothing twice.
 * @param {string} unit
 */
export function scriptOf(unit) {
  const rows = clipsOf(unit).map((c) => `  [${JSON.stringify(c.ask)}, "${c.id}", ${c.start}, ${c.end}],`).join("\n");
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
