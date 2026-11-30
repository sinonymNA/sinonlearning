// The brackets. Every bracket has exactly 32 contenders (checked by a test). Names only: the art is generated pixel creatures, so nothing here uses anyone's artwork.
// To add a bracket: add one entry with `id`, `title`, `blurb` and 32 unique names.
const B = (id, title, blurb, hue, names) => ({ id, title, blurb, hue, names: names.split("|").map((s) => s.trim()) });

export const BRACKETS = [
  B("cartoons", "Best Cartoon", "Which cartoon wins it all?", "#ff5d73",
    "SpongeBob|Bluey|Tom and Jerry|Scooby-Doo|Looney Tunes|The Simpsons|Adventure Time|Gravity Falls|Phineas and Ferb|Teen Titans Go!|Steven Universe|Avatar: The Last Airbender|Kim Possible|Ben 10|Powerpuff Girls|Dexter's Laboratory|Courage the Cowardly Dog|Ed, Edd n Eddy|Fairly OddParents|Rugrats|Hey Arnold!|Recess|The Amazing World of Gumball|Regular Show|We Bare Bears|Miraculous Ladybug|PAW Patrol|Peppa Pig|Mickey Mouse Clubhouse|Wild Kratts|Arthur|Danny Phantom"),
  B("anime", "Best Anime", "Shonen, Ghibli and everything between.", "#ff8a1f",
    "Naruto|Dragon Ball Z|One Piece|Pokémon|My Hero Academia|Demon Slayer|Attack on Titan|Sailor Moon|Spy x Family|Jujutsu Kaisen|Bleach|Fullmetal Alchemist|Haikyuu!!|Yu-Gi-Oh!|Digimon|Spirited Away|My Neighbor Totoro|Fairy Tail|Black Clover|Hunter x Hunter|One-Punch Man|Dr. Stone|Cardcaptor Sakura|Inuyasha|Sword Art Online|Kiki's Delivery Service|Howl's Moving Castle|Beyblade|Yo-kai Watch|Doraemon|Blue Lock|Mob Psycho 100"),
  B("foods", "Best Food", "Dinner table showdown.", "#ffd23f",
    "Pizza|Tacos|Burgers|Spaghetti|Mac and Cheese|Fried Chicken|Chicken Nuggets|French Fries|Hot Dogs|Sushi|Ramen|Pancakes|Waffles|Grilled Cheese|Nachos|Burritos|Chicken Alfredo|Lasagna|BBQ Ribs|Steak|Mashed Potatoes|Corn Dogs|Quesadillas|Fried Rice|Dumplings|Biscuits and Gravy|Chicken Pot Pie|Meatballs|Pulled Pork|Shrimp|Garlic Bread|Egg Rolls"),
  B("candy", "Best Candy", "Sweet tooth tournament.", "#ff3d9a",
    "Snickers|Reese's Cups|Skittles|M&M's|Twix|Kit Kat|Starburst|Sour Patch Kids|Hershey's Bar|Milky Way|3 Musketeers|Butterfinger|Twizzlers|Swedish Fish|Gummy Bears|Jolly Ranchers|Airheads|Nerds|Laffy Taffy|Tootsie Roll|Pop Rocks|Warheads|Candy Corn|Milk Duds|Whoppers|Junior Mints|Smarties|Dum Dums|Blow Pops|Mike and Ike|Jawbreakers|Fun Dip"),
  B("fastfood", "Best Fast Food", "Drive-thru championship.", "#ff4d5a",
    "McDonald's|Chick-fil-A|Wendy's|Burger King|Taco Bell|Chipotle|Subway|Pizza Hut|Domino's|Papa John's|Sonic|Whataburger|In-N-Out|Five Guys|Popeyes|KFC|Panda Express|Waffle House|Starbucks|Dunkin'|Krispy Kreme|Dairy Queen|Panera|Jimmy John's|Arby's|Culver's|Jack in the Box|Raising Cane's|Zaxby's|Cook Out|Wingstop|Little Caesars"),
  B("games", "Best Video Game", "Press start. Pick one.", "#3ee6ff",
    "Minecraft|Fortnite|Roblox|Mario Kart|Super Mario Bros.|Pokémon|Zelda: Breath of the Wild|Among Us|Fall Guys|Sonic the Hedgehog|Animal Crossing|Super Smash Bros.|Splatoon|Kirby|Pac-Man|Tetris|Just Dance|EA Sports FC|Madden NFL|NBA 2K|Rocket League|Overwatch|Brawl Stars|Clash Royale|Subway Surfers|Temple Run|Angry Birds|Candy Crush|Geometry Dash|Stardew Valley|Lego Star Wars|Mario Party"),
  B("movies", "Best Disney or Pixar Movie", "Animated movie night.", "#9b6bff",
    "Frozen|Moana|Toy Story|Finding Nemo|The Lion King|Encanto|Coco|Inside Out|Up|Cars|Monsters, Inc.|The Incredibles|Aladdin|Beauty and the Beast|Cinderella|The Little Mermaid|Tangled|Zootopia|Big Hero 6|Wreck-It Ralph|Ratatouille|WALL-E|Brave|Finding Dory|Lilo & Stitch|Mulan|Hercules|Tarzan|Bolt|Raya and the Last Dragon|Turning Red|Luca"),
  B("heroes", "Best Superhero", "Capes, masks and mutants.", "#7cff4f",
    "Spider-Man|Batman|Superman|Iron Man|Captain America|Thor|Hulk|Black Panther|Wonder Woman|The Flash|Aquaman|Black Widow|Doctor Strange|Ant-Man|Captain Marvel|Wolverine|Storm|Hawkeye|Scarlet Witch|Miles Morales|Spider-Gwen|Green Lantern|Cyborg|Supergirl|Batgirl|Robin|Nightwing|Shazam|Star-Lord|Groot|Rocket|Ms. Marvel"),
  B("animals", "Best Animal", "Which creature rules?", "#2fd1a5",
    "Dog|Cat|Dolphin|Elephant|Lion|Tiger|Panda|Penguin|Giraffe|Monkey|Horse|Owl|Koala|Fox|Wolf|Bear|Sloth|Octopus|Shark|Whale|Turtle|Frog|Bunny|Hedgehog|Otter|Kangaroo|Cheetah|Eagle|Flamingo|Red Panda|Axolotl|Capybara"),
  B("desserts", "Best Dessert", "Save room for this one.", "#ff9bc4",
    "Chocolate Chip Cookies|Ice Cream Sundae|Brownies|Cheesecake|Cupcakes|Donuts|Apple Pie|Pumpkin Pie|Funnel Cake|Banana Pudding|Churros|Cookie Dough|Milkshake|Cinnamon Rolls|Rice Krispies Treats|S'mores|Cake Pops|Macarons|Tiramisu|Key Lime Pie|Peach Cobbler|Red Velvet Cake|Oreos|Pop-Tarts|Ice Cream Sandwich|Popsicle|Snow Cone|Cotton Candy|Chocolate Cake|Lemon Bars|Sugar Cookies|Fudge"),
  B("snacks", "Best Snack", "Lunchbox legends.", "#ffb02e",
    "Doritos|Takis|Cheetos|Pringles|Lay's|Goldfish|Cheez-It|Chips Ahoy|Popcorn|Pretzels|Fruit Snacks|Gushers|Uncrustables|Hot Cheetos|Funyuns|Ritz Crackers|Trail Mix|Beef Jerky|Pizza Rolls|Bagel Bites|Zebra Cakes|Nutter Butters|Animal Crackers|Teddy Grahams|Sun Chips|Ruffles|Tostitos|Fritos|Combos|Rice Krispies|Cheez Balls|Granola Bars"),
];
export const bracketById = (id) => BRACKETS.find((b) => b.id === id);
