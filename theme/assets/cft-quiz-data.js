/* City Fun Time: the question library (2026-12-30, the user: "spice up the question library... i keep answering the same questions to beat
   local bosses"). One question a line: question|right answer|wrong|wrong(|wrong). The quiz shuffles the answers; G.quizPick (cft-game.js)
   takes the ones you have not had yet. Loaded after cft-content.js; it adds to its D.QUIZ.
     coffee (Barista Bianca), granny (Granny Smith), posh (Sir Reginald): the first lines of each are our own, about what they love
     trivia (every boss, the professor), smart (Okafor's final exam)
   The general ones come from the Open Trivia Database (https://opentdb.com), licence CC BY-SA 4.0
   (https://creativecommons.org/licenses/by-sa/4.0/): a selection, sorted into other groups, some spelling changed. This file is shared under
   the same licence, and Settings in the game gives the credit: keep both. A question that turns out wrong or stale: delete its line. */
(function () {
'use strict';
const D = window.CFT_DATA; if (!D || !D.QUIZ || D.QUIZ_MORE) return;
D.QUIZ_MORE = {
coffee: `
Which has less milk foam on top?|A flat white|A cappuccino|A babyccino
What does "espresso" mean, roughly?|Pressed out|Very expensive|Good morning
Coffee was first drunk as we know it in...|Yemen|Norway|Peru
Which bean has more caffeine?|Robusta|Arabica|Jelly
An americano is espresso with...|Hot water|Maple syrup|Orange juice
An affogato is espresso poured over...|Ice cream|Toast|Oatmeal
A macchiato is an espresso "marked" with...|A little milk foam|A felt pen|Cinnamon
A mocha is a latte with...|Chocolate|Peanut butter|Mint tea
What is latte art made with?|Steamed milk|Icing sugar|White paint
"Latte" is Italian for...|Milk|Coffee|Late
What colour is a coffee cherry when it is ripe?|Red|Blue|Brown
What does roasting do to green coffee beans?|Turns them brown|Makes them bigger than eggs|Takes out all the caffeine
Cold brew is made by steeping coffee in cold water for...|Many hours|One minute|A whole month
A French press works with...|A plunger|A propeller|A paper hat
Which of these is ground the finest?|Turkish coffee|French press coffee|Cold brew coffee
Which country drinks the most coffee per person?|Finland|Egypt|Mexico
The person making your coffee is a...|Barista|Sommelier|Chorister
What is crema?|The golden foam on an espresso|A cream cake|A type of cup
Which plant do coffee beans grow on?|A shrub with cherries|A vine with pods|A cactus
What is the holder with the handle on an espresso machine called?|Portafilter|Periscope|Pitchfork
Matcha is made from...|Green tea|Pistachio|Spinach
What gives chai its kick?|Spices|Caramel|Fizz
Which part of the cocoa plant becomes chocolate?|The beans|The leaves|The roots
A "doppio" is...|A double espresso|A small dog|A paper cup
What is a cortado?|Espresso cut with warm milk|A card game|A Spanish cookie
Vietnamese iced coffee is often sweetened with...|Condensed milk|Honeycomb|Apple juice
Which of these has the most caffeine per cup?|Filter coffee|Green tea|Hot chocolate
What does a barista do with a tamper?|Presses the coffee flat|Stirs the milk|Counts the tips
The café is full. One seat, one laptop, one empty cup, four hours. This is...|A camper|A sculpture|A tax inspector
Where does most of the world's vanilla come from?|Madagascar|Iceland|Belgium
A croissant should be...|Flaky|Chewy|See-through`,
granny: `
In bingo, "legs eleven" is the number...|11|7|77
What do you shout when your card is full?|Bingo!|Yahtzee!|Timber!
What are the two main stitches in knitting?|Knit and purl|Hop and skip|Zig and zag
Crochet is done with...|A hook|Two spoons|A fork
Wool comes from...|Sheep|Cotton plants|Geese
What makes bread rise?|Yeast|Salt|Encouragement
"A stitch in time saves..."|Nine|Lives|Money
"An apple a day keeps the ... away."|Doctor|Dentist|Neighbour
"Too many cooks spoil the..."|Broth|Party|Kitchen
"Don't count your chickens before they..."|Hatch|Cross the road|Retire
"The early bird catches the..."|Worm|Bus|Flu
"You can't teach an old dog new..."|Tricks|Songs|Passwords
"A watched pot never..."|Boils|Blinks|Complains
What goes in a classic shortbread besides flour and sugar?|Butter|Eggs|Raisins
Which spice gives gingerbread its name?|Ginger|Nutmeg|Paprika
How do you keep cookies soft in the tin?|Add a slice of bread|Add an ice cube|Sing to them
What do you call a hat for a teapot?|A tea cosy|A pot beret|A steam helmet
What takes the smell out of a fridge?|Baking soda|Icing sugar|A stern look
What is a doily?|A lace mat|A small doll|A kind of cheese
Moths love to eat...|Wool sweaters|Teaspoons|Wallpaper paste
Jam is mostly fruit and...|Sugar|Gelatin|Flour
What does a quilt have that a blanket doesn't?|Layers stitched together|Sleeves|A zip
Which card game do you play alone?|Solitaire|Bridge|Go Fish
How many dominoes are in a double-six set?|28|12|52
What is a thimble for?|Protecting your finger|Measuring sugar|Ringing for dinner
Which fruit is in a traditional tarte Tatin?|Apple|Banana|Grape
Which flower turns its young head to the sun?|Sunflower|Tulip|Rose
How many cards are in a normal deck, without jokers?|52|48|60
What is the best way to eat Granny's soup?|Two bowls|In a hurry|With a phone in your hand
What do you call the loops on a knitting needle all together?|Stitches|Noodles|Rows of tea
Which of these is a kind of needlework?|Cross-stitch|Cross-country|Crossword
"When life gives you lemons, make..."|Lemonade|A complaint|Room
What color is a Steller's Jay?|blue and black|blue and grey|blue and white|grey and black
Which is the national animal of India?|Tiger|Lion|Horse|Camel
What colour is the female blackbird?|Brown|Black|White|Yellow
Which breed of dog is traditionally associated with firefighters?|Dalmatians|German Shepherd|Great Dane|Mastiff
Hippocampus is the Latin name for which marine creature?|Seahorse|Dolphin|Whale|Octopus
What is the scientific name for modern day humans?|Homo Sapiens|Homo Ergaster|Homo Erectus|Homo Neanderthalensis
What do you call a baby bat?|Pup|Cub|Chick|Kid
What is the name of a rabbit's abode?|Burrow|Nest|Den|Dray
Wombats are native to which Country?|Australia|New Zealand|Papua New Guinea|Palau
How many legs do butterflies have?|6|2|4|0
What is the fastest land animal?|Cheetah|Lion|Thomson's Gazelle|Pronghorn Antelope
Which class of animals are newts members of?|Amphibian|Fish|Reptiles|Mammals`,
posh: `
When do you start eating at a formal dinner?|When the host does|When you are hungry|When the soup is gone
Which glass is filled first at a formal table?|Water|Champagne|The goldfish's
On which side of the plate does the fork go?|The left|The right|The top
A black-tie dinner means...|A tuxedo or evening dress|Any black T-shirt|A tie and swim shorts
What does RSVP ask you to do?|Reply|Bring wine|Come early
A monocle is worn on...|One eye|Both ears|One shoe
The Orient Express was a famous...|Train|Racehorse|Department store
Caviar is...|Fish eggs|Black rice|Pickled grapes
A butler looks after...|A household|A bakery|A golf course
What is a sommelier an expert in?|Wine|Hats|Summer houses
Which game is played with hoops, mallets and balls on a lawn?|Croquet|Cricket|Lacrosse
In golf, one stroke under par is a...|Birdie|Bogey|Bunker
How many players does a polo team have on the field?|4|7|11
What do you call a person who looks after horses?|A groom|A bride|A valet
Which city is the home of the opera house La Scala?|Milan|Vienna|Paris
A regatta is a series of...|Boat races|Balls|Auctions
What does a cummerbund go around?|Your waist|Your neck|Your hat
Which stone is the hardest?|Diamond|Ruby|Pearl
Pearls come from...|Oysters|Volcanoes|Swans
"Haute couture" is about...|Clothes|Cooking|Horses
Where does Champagne have to come from?|France|Italy|The top shelf
Which part of a tailcoat is long?|The back|The sleeves|The invoice
What do you do with your napkin when you sit down?|Put it on your lap|Fold it into a swan|Wave it for service
Who bids at an auction?|The buyers|The paintings|The auctioneer
What are cufflinks for?|Closing shirt cuffs|Locking bicycles|Holding napkins
A dowager is...|A titled widow|A small carriage|A slice of cake
Which piece of cutlery is for soup?|The round spoon|The fish knife|The ladle
An heirloom is something...|Handed down in a family|Woven on a loom|Won at cards
Good investments grow because of compound...|Interest|Fractures|Gossip
Who painted the Sistine Chapel?|Michelangelo|Leonardo da Vinci|Pablo Picasso|Raphael
Who painted the Mona Lisa?|Leonardo da Vinci|Pablo Picasso|Vincent van Gogh|Michelangelo
Which artist painted the late 15th century mural 'The Last Supper'?|Leonardo da Vinci|Piero della Francesca|Paolo Uccello|Luca Pacioli
Who painted The Starry Night?|Vincent van Gogh|Pablo Picasso|Leonardo da Vinci|Michelangelo
Who sculpted the statue of David?|Michelangelo|Gian Lorenzo Bernini|Auguste Rodin|Donatello
What is the name of the Japanese art of folding paper into decorative shapes and figures?|Origami|Sumi-e|Ukiyo-e|Haiku
Who painted "Swans Reflecting Elephants", "Sleep", and "The Persistence of Memory"?|Salvador Dali|Jackson Pollock|Vincent van Gogh|Edgar Degas
What is a fundamental element of the Gothic style of architecture?|pointed arch|coffered ceilings|façades surmounted by a pediment|internal frescoes
What weak point of Achilles was exploited by the Trojan prince, Paris?|Heel|Neck|Back|Calf
What mythological creatures have women's faces and vultures' bodies?|Harpies|Mermaids|Nymph|Lilith
What mythology did the god "Apollo" come from?|Greek and Roman|Roman and Spanish|Greek and Chinese|Greek, Roman and Norse
The Nike apparel and footwear brand takes its name from the Greek goddess of what?|Victory|Courage|Strength|Honor
Who was the King of Gods in Ancient Greek mythology?|Zeus|Apollo|Hermes|Poseidon
In Greek mythology, who is the god of wine?|Dionysus|Hephaestus|Demeter|Apollo`,
trivia: `
When someone is cowardly, they are said to have what color belly?|Yellow|Green|Red|Blue
What do the letters of the fast food chain KFC stand for?|Kentucky Fried Chicken|Kentucky Fresh Cheese|Kibbled Freaky Cow|Kiwi Food Cut
In which cardinal direction does the Sun rise from?|East|West|North|South
How many furlongs are there in a mile?|Eight|Two|Four|Six
The New York Times slogan is, "All the News That's Fit to…"|Print|Digest|Look|Read
Gouda cheese is from which European country?|The Netherlands|Belgium|Germany|France
How would one say goodbye in Spanish?|Adiós|Hola|Au Revoir|Salir
How many letters are in the English alphabet?|26|30|17|5
According to the Book of Genesis in the Old Testament, how many days did it take God to create the world?|Six|Seven|One|Twelve
What word represents the letter 'T' in the NATO phonetic alphabet?|Tango|Target|Taxi|Turkey
What are Panama hats made out of?|Straw|Silk|Hemp|Flax
How many syllables make up a haiku?|17|15|10|21
What do sailors call the front of a boat?|Bow|Stern|Port|Starboard
What fruit is a traditional ingredient of a Black Forest Gateau?|Cherries|Apricots|Raisins|Apples
The word "dozen" usually refers to a group of how many objects?|12|6|20|10
What is the Zodiac symbol for Gemini?|Twins|Fish|Scales|Maiden
Red Vines is a brand of what type of candy?|Licorice|Lollipop|Chocolate|Bubblegum
In the English language, what is the name of the "&" character?|Ampersand|Eightslash|And Sign|Obelus
On a dartboard, what number is directly opposite No. 1?|19|20|12|15
Which country has the Union Jack in its flag?|New Zealand|South Africa|Canada|Hong Kong
Which type of cutlery is most suited for eating soup?|Spoon|Fork|Knife|Chopsticks
Which language is most widely spoken in Switzerland?|German|French|Italian|Swiss
Which is the second largest native language spoken in Spain by numbers of speakers?|Catalan|Portuguese|Spanish|French
What is the shape of the toy invented by Hungarian professor Ernő Rubik?|Cube|Sphere|Cylinder|Pyramid
Who is the author of Jurassic Park?|Michael Crichton|Peter Benchley|Chuck Paluhniuk|Irvine Welsh
In "Shrek", what comedic actor voices Donkey?|Eddie Murphy|Chris Rock|Richard Pryor|Bernie Mac
What is the French word for "fish"?|poisson|fiche|escargot|mer
The tale of Robin Hood originates from which country?|England|France|Portugal|Scotland
Area 51 is located in which US state?|Nevada|Arizona|New Mexico|Utah
What is the nickname of the US state of California?|Golden State|Sunshine State|Bay State|Treasure State
The Quran is the holy book of which Abrahamic religion?|Islam|Christianity|Judaism|Rastafarianism
What do the letters in the GMT time zone stand for?|Greenwich Mean Time|Global Meridian Time|General Median Time|Glasgow Man Time
What is the name of the poker hand containing three of a kind and a pair?|Full House|Flush|Straight|High card
What is on display in the Madame Tussaud's museum in London?|Wax sculptures|Designer clothing|Unreleased film reels|Vintage cars
What kind of aircraft was developed by Igor Sikorsky in the United States in 1942?|Helicopter|Stealth Blimp|Jet|Space Capsule
What is Cuba's official, most widely spoken language?|Spanish|Portuguese|French|Italian
What is the currency of India and Pakistan as well as a few other Asian countries?|Rupee|Riyal|Peso|Dinar
Which canal connects the Mediterranean Sea with the Red Sea?|Suez Canal|Panama Canal|Sinai Canal|Qaraqum Canal
The American company "Campbell's" is most well known for making what food product?|Canned soups|Chocolate|Soft drinks|Sausages
A criminal who has "cooked the books" has engaged in what kind of illegal behavior?|Accounting Fraud|Money Laundering|Extortion|Blackmail
What element has the chemical symbol Kr?|Krypton|Kerosine|Kineticium|Curium
In a standard Gregorian calendar, how many months begin with the letter 'J'?|Three|Four|Five|Two
What geometric shape is generally used for stop signs?|Octagon|Hexagon|Circle|Triangle
Which sign of the zodiac comes between Virgo and Scorpio?|Libra|Gemini|Taurus|Capricorn
What organ of the body produces bile?|Liver|Gallbladder|Pancreas|Stomach
Of the following months, which has the most amount of days?|December|April|September|November
When one is "envious", they are said to be what color?|Green|Red|Blue|Yellow
What is the most frequently used letter in the english alphabet?|E|A|I|O
According to the nursery rhyme, what fruit did Little Jack Horner pull out of his Christmas pie?|Plum|Apple|Peach|Pear
What company owns Outlook?|Microsoft|Google|Apple|Yahoo
Terry Gilliam was an animator that worked with which British comedy group?|Monty Python|The Goodies‎|The League of Gentlemen‎|The Penny Dreadfuls
What is the first book of the Old Testament?|Genesis|Exodus|Leviticus|Numbers
In aerodynamics, which force pushes an object upwards?|Lift|Drag|Weight|Thrust
What is the perimeter of a circle more commonly known as?|Circumference|Diameter|Radius|Arc
Earth is located in which galaxy?|The Milky Way Galaxy|The Mars Galaxy|The Galaxy Note|The Black Hole
How many colors are there in a rainbow?|7|8|9|10
What is the full meaning of RAM?|Random Access Memory|Random Assist Memory|Rand Assist Mandate|Ram
Antibiotics are generally taken to combat what?|Bacterial infections|Viruses|Migraines|Muscular pains
The Flag of the European Union has how many stars on it?|12|10|14|16
What do sailors call the back of a boat?|Stern|Bow|Starboard|Port
What is the Spanish word for "donkey"?|Burro|Caballo|Toro|Perro
What is the largest living species of penguin?|Emperor|King|Gentoo|Adele
Who is depicted on the US hundred dollar bill?|Benjamin Franklin|George Washington|Abraham Lincoln|Thomas Jefferson
If you are traveling at a speed of 80 mph, how long will it take you to drive 80 miles?|60 minutes|90 minutes|30 minutes|50 minutes
What is the official language of Brazil?|Portuguese|Brazilian|Spanish|English
What is H2O?|Water|Oxygen|Hydrogen|None
What do sailors call the right side of a boat?|Starboard|Port|Stern|Bow
What was the first ever London Underground line to be built?|Metropolitan Line|Circle Line|Bakerloo Line|Victoria Line
What is the closest planet to our solar system's sun?|Mercury|Mars|Jupiter|Earth
If you are caught "Goldbricking", what are you doing wrong?|Slacking|Smoking|Stealing|Cheating
What do sailors call the left side of a boat?|Port|Starboard|Bow|Stern
Trypophobia is the fear of|groups of holes|swimming in deep water|public speaking|eating too much
Which chemical element, number 11 in the Periodic table, has the symbol Na?|Sodium|Carbon|Lead|Nitrogen
What nuts are used in the production of marzipan?|Almonds|Peanuts|Walnuts|Pistachios
What is the name of the extra pedal on a manual or standard transmission car?|Clutch|Shifter|Booster|Parking Brake
What is the shortest month of the year?|February|December|April|September
How many cards are there in a standard deck of playing cards?|52|32|40|64
What does VR stand for?|Virtual Reality|Very Real|Visual Recognition|Voice Recognition
What is the Italian word for "tomato"?|Pomodoro|Aglio|Cipolla|Peperoncino
The phrase "accident waiting to happen" is an example of what type of figure of speech?|Idiom|Simile|Metaphor|Analogy
What year was the first Apple iPod introduced?|2001|2000|1999|1998
Rolex is a company that specializes in what type of product?|Watches|Cars|Computers|Sports equipment
A statue of Charles Darwin sits in what London museum?|Natural History Museum|Tate|British Museum|Science Museum
Which month is Black History Month in the US?|February|May|November|August
Which item of clothing is usually worn by a Scotsman at a wedding?|Kilt|Skirt|Dress|Rhobes
In the Morse code, which letter is indicated by 3 dots?|S|O|A|C
Astraphobia is the irrational fear of what?|Thunder|Rain|Wind|Snow
A doctor with a PhD is a doctor of what?|Philosophy|Psychology|Phrenology|Physical Therapy
What is the world's most expensive spice by weight?|Saffron|Cinnamon|Cardamom|Vanilla
What character was once considered to be the 27th letter of the alphabet?|Ampersand|Interrobang|Tilde|Pilcrow
What was the original name of the search engine "Google"?|BackRub|CatMassage|SearchPro|Netscape Navigator
If a person's hair is described as 'Titian', what colour is it?|Red|Blonde|Brunette|Black
The architect known as Le Corbusier was an important figure in what style of architecture?|Modernism|Neoclassical|Baroque|Gothic Revival
What English word means to "think deeply"?|Contemplate|Confiscate|Constipate|Condensate
What was the soft drink Pepsi originally introduced as?|Brad's Drink|Pepsin Pop|Carolina Cola|Pepsin Syrup
This field is sometimes known as "The Dismal Science."|Economics|Philosophy|Politics|Physics
What is the name given to Indian food cooked over charcoal in a clay oven?|Tandoori|Biryani|Pani puri|Tiki masala
Which river flows through the Scottish city of Glasgow?|Clyde|Tay|Dee|Tweed
What is the highest number of Michelin stars a restaurant can receive?|Three|Four|Five|Six
What does a milliner make and sell?|Hats|Shoes|Belts|Shirts
What is the currency of Poland?|Złoty|Ruble|Euro|Krone
What is the official language in Barcelona beside Spanish?|Catalan|Galician|French|Basque
What is the star sign of someone born on Valentines day?|Aquarius|Pisces|Capricorn|Scorpio
What is the Portuguese word for "Brazil"?|Brasil|Brazil|Brasilia|Brasíl
In which country was the 1992 Summer Olympics Games held?|Spain|Russia|Korea|USA
"Gum arabic" is a natural gum consisting of the hardened sap of which tree species?|Acacia|Palm|Ficus|Eucalyptus
What do the Dutch call their language?|Nederlands|Dansk|Deutsch|Hollander
The Fields Medal, one of the most sought after awards in mathematics, is awarded every how many years?|4|3|5|6
In which country was the Michelin tire company founded in 1889?|France|United Kingdom|Italy|Germany
Which essential condiment is also known as Japanese horseradish?|Wasabi|Mentsuyu|Karashi|Ponzu
What is the last letter of the Greek alphabet?|Omega|Mu|Epsilon|Kappa
What year was Apple Inc. founded?|1976|1978|1980|1974
What Latin phrase roughly translates to "seize the day"?|Carpe diem|Memento mori|Plus ultra|Sic semper tyrannis
Which mountain has the highest peak in Europe?|Mount Elbrus, Russia|Shkhara, Georgia|Mount Ararat, Turkey|Mont Blanc, France
All Souls and Merton are constituent colleges of what university?|Oxford|Cambridge|Manchester|Leeds
Which country drives on the left side of the road?|Japan|Germany|Russia|China
What is the real name of viral internet meme Grumpy Cat?|Tardar Sauce|Lil Bub|Maru|Colonel Meow
Coleslaw originated from which European country?|The Netherlands|United Kingdom|Denmark|Germany
Who is the founder of "The Lego Group"?|Ole Kirk Christiansen|Jens Niels Christiansen|Kirstine Christiansen|Gerhardt Kirk Christiansen
What year was Walt Disney born?|1901|1902|1903|1900
Which mountain has the highest peak in Africa?|Mount Kilimanjaro, Tanzania|Mount Kenya, Kenya|Mount Stanley, DR Congo/Uganda|Mount Speke, Uganda
What is the unit of currency in Laos?|Kip|Ruble|Konra|Dollar
What name represents the letter "M" in the NATO phonetic alphabet?|Mike|Matthew|Mark|Max
What does the "G" mean in "G-Man"?|Government|Going|Ghost|Geronimo
Frank Lloyd Wright was the architect behind what famous building?|The Guggenheim|Villa Savoye|Sydney Opera House|The Space Needle
When did the website "Facebook" launch?|2004|2005|2003|2006
What is the defining characteristic of someone who is described as hirsute?|Hairy|Rude|Funny|Tall
What is a Burgee?|A flag|A rope|A window|A type of food
How many moons does the Earth have?|1|0|2|3
What is the chemical symbol for Helium?|He|H|Hg|Hs
What lies at the center of our galaxy?|A black hole|A wormhole|A supernova|A quasar
What is the standard SI unit for time?|Second|Minute|Hour|Day
Which element has the chemical symbol 'Fe'?|Iron|Gold|Silver|Tin
How many planets are in our Solar System?|Eight|Nine|Seven|Ten
What is the thin, outermost layer of the Earth?|Crust|Exosphere|Mantle|Outer Core
What is the powerhouse of the cell?|Mitochondria|Ribosome|Redbull|Nucleus
Who is the chemical element Curium named after?|Marie & Pierre Curie|The Curiosity Rover|Curious George|Stephen Curry
What does DNA stand for?|Deoxyribonucleic Acid|Deoxyribogenetic Acid|Deoxyribogenetic Atoms|Detoxic Acid
What was the name of the first artificial Earth satellite, launched by the Soviet Union in 1957?|Sputnik 1|Soyuz 7K-OK|Zenit-2|Voskhod 3KV
What produces the green colour of most plant leaves?|Chlorophyll|Light refraction|Natural pigments|UV radiation
What is the hottest planet in the solar system|Venus|Jupiter|Mercury|Mars
This element, when overcome with extreme heat and pressure, creates diamonds.|Carbon|Nitrogen|Oxygen|Hydrogen
What does the letter 'S' stand for in 'NASA'?|Space|Science|Society|Star
About what percentage of the Earth's surface is water?|70%|30%|50%|90%
The human heart has how many chambers?|4|2|6|3
Which gas forms about 78% of the Earth's atmosphere?|Nitrogen|Oxygen|Argon|Carbon Dioxide
Dry ice is the solid form of what substance?|Carbon dioxide|Nitrogen|Ammonia|Oxygen
What is the largest planet in the Solar System?|Jupiter|Saturn|Earth|Mars
Which Apollo mission was the first one to land on the Moon?|Apollo 11|Apollo 10|Apollo 9|Apollo 13
What is the elemental symbol for mercury?|Hg|Me|Mc|Hy
What is the official name of the star located closest to the North Celestial Pole?|Polaris|Eridanus|Gamma Cephei|Iota Cephei
What animal takes part in Schrödinger's most famous thought experiment?|Cat|Dog|Bat|Butterfly
Which is the most abundant element in the universe?|Hydrogen|Helium|Lithium|Oxygen
How many bones are in the human body?|206|203|209|200
What is the standard SI unit for distance?|Metre|Angstrom|Foot|Fathom
Which noble gas has the lowest atomic number?|Helium|Neon|Argon|Krypton
Which type of rock is created by intense heat AND pressure?|Metamorphic|Sedimentary|Igneous|Diamond
Stars consist mainly of hydrogen and which other gas?|Helium|Oxygen|Argon|Nitrogen
Rhinoplasty is a surgical procedure on what part of the human body?|Nose|Ears|Chin|Neck
What is the standard SI unit for mass?|Kilogram|Tonne|Pound|Gram
The asteroid belt is located between which two planets?|Mars and Jupiter|Jupiter and Saturn|Mercury and Venus|Earth and Mars
Who discovered the Law of Gravity?|Sir Isaac Newton|Galileo Galilei|Charles Darwin|Albert Einstein
What is the first element on the periodic table?|Hydrogen|Helium|Oxygen|Lithium
What name is given to all baby marsupials?|Joey|Calf|Pup|Cub
Which is the longest bone in the human body?|Femur|Scapula|Fibula|Ulna
What is the unit of electrical resistance?|Ohm|Mho|Tesla|Joule
How many moons does Pluto have?|Five|Two|Three|One
What is the common name of the chemical compound "dihydrogen monoxide"?|Water|Methane|Ammonia|Laughing Gas
What is the standard SI unit for temperature?|Kelvin|Fahrenheit|Celsius|Rankine
What is the capital of Bangladesh?|Dhaka|Khulna|London|Lahore
What is the name of New Zealand's indigenous people?|Maori|Vikings|Polynesians|Samoans
The Alps are a mountain range on which continent?|Europe|North America|Asia|Africa
What is the largest hot desert in the world?|Sahara|Gobi|Mojave|Kalahari
Where was the ancient city of Pompeii?|Italy|East Africa|South America|Pompilanus
What is the official language in Liechtenstein?|German|French|English|Italian
Which area of Eastern Europe is famous for its association with vampires?|Transylvania|Silesia|Macedonia|Slovakia
What is the capital of Romania?|Bucharest|Bratislava|Belgrade|Budapest
What is Canada's smallest province?|Prince Edward Island|New Brunswick|Nova Scotia|Yukon
Guyana is in which continent?|South America|Africa|North America|Asia
What is the name of the ocean that Hawaii is located in?|Pacific|Atlantic|Indian|Arctic
Which continent is considered the largest and most populous continent in the world?|Asia|Africa|Europe|North America
How many federal states does Germany have?|16|13|32|25
In which ocean is the Réunion island?|Indian Ocean|Atlantic Ocean|South Pacific Ocean|North Pacific Ocean
Which country features a maple leaf on its flag?|Canada|Mexico|Brazil|India
What colour is the circle on the Japanese flag?|Red|White|Yellow|Black
What is Laos?|Country|Region|River|City
On which continent does the Andes mountain range lie?|South America|Europe|Asia|Africa
What is the capital of Jamaica?|Kingston|San Juan|Port-au-Prince|Bridgetown
Which UK country features a dragon on their flag?|Wales|England|North Ireland|Scotland
What is the name of the peninsula containing Spain and Portugal?|Iberian Peninsula|European Peninsula|Peloponnesian Peninsula|Scandinavian Peninsula
What is the smallest country in the world?|Vatican City|Maldives|Monaco|Malta
What is the capital of the American state of Arizona?|Phoenix|Montgomery|Tallahassee|Raleigh
The body of the Egyptian Sphinx was based on which animal?|Lion|Bull|Horse|Dog
What is the capital of Scotland?|Edinburgh|Glasgow|Dundee|London
About how many countries are there in the world?|200|100|300|500
What is the Polish city known to Germans as Danzig?|Gdańsk|Warsaw|Zakopane|Poznań
How many countries does Mexico border?|3|2|4|1
Which US state has the highest population?|California|New York|Texas|Florida
Which US state is nicknamed "The Golden State"?|California|Florida|New Mexico|Alaska
Which city is the capital of the United States of America?|Washington D.C|Seattle|Albany|Los Angeles
What is the largest country in the world?|Russia|Canada|China|United States
What country is the second largest in the world by area?|Canada|Russia|China|United States of America
Which country is the home of the largest Japanese population outside of Japan?|Brazil|China|Russia|The United States
Greenland is a part of which kingdom?|Denmark|Sweden|Norway|United Kingdom
Which US state is furthest north east?|Maine|New York|Georgia|Florida
What is the official language of Costa Rica?|Spanish|English|Portuguese|Creole
What is the capital of South Korea?|Seoul|Pyongyang|Taegu|Kitakyushu
What is the nickname for the US state Delaware?|The First State|The Fiftieth State|The Second State|The Sixteenth State
The country of Belize borders which country?|Guatemala|Laos|Perú|Kenya
Which Borough is the farthest in the north of New York City?|Bronx|Queens|Brooklyn|Manhattan
What state is the largest state of the United States of America?|Alaska|California|Texas|Washington
What is the capital of Denmark?|Copenhagen|Aarhus|Odense|Aalborg
In which Indian city can the Taj Mahal be found?|Agra|Mumbai|Faridabad|Thane
Vatican City, the smallest country in the world, is fully enclosed by which country?|Italy|France|Spain|Germany
How many stars are featured on New Zealand's flag?|4|5|2|0
How many US states start with the letter K?|Two|One|None|Three
Where would you find the "Spanish Steps"?|Rome, Italy|Barcelona, Spain|Berlin, Germany|London, England
How many countries does the United States share a land border with?|2|1|3|4
What is the capital of India?|New Delhi|Beijing|Montreal|Tithi
Which small country is located between the borders of France and Spain?|Andorra|San Marino|Vatican City|Lichtenstein
Which European city is known as the "City of Light"?|Paris|Rome|London|Madrid
What is the capital of Spain?|Madrid|Barcelona|Sevilla|Toledo
What is the largest country, by area, that has only one time zone?|China|Canada|India|Russia
Which city is the biggest in Canada?|Toronto|Montreal|Vancouver|Ottawa
On what street did the 1666 Great Fire of London start?|Pudding Lane|Baker Street|Houses of Parliament|St Paul's Cathedral
In which country was the Statue of Liberty built and exported to the United States of America?|France|Germany|Spain|England
What is widely considered to be the oldest civilization known to mankind?|Sumeria|Babylon|Assyria|Phoenicia
How many manned moon landings have there been?|6|1|3|7
To what political party did Abraham Lincoln belong when elected POTUS?|Republican|Democrat|Independent|Whig
What was the name commonly given to the ancient trade routes that connected the East and West of Eurasia?|Silk Road|Spice Road|Clay Road|Salt Road
Who was the first American in space?|Alan Shephard|Neil Armstrong|John Glenn|Jim Lovell
What is the historical name of Sri Lanka?|Ceylon|Myanmar|Colombo|Badulla
When did the Byzantine Empire collapse?|1453|1299|1353|1498
Who was the first prime minister of Canada?|John Macdonald|John Abbott|Alexander Mackenzie|Robert Borden
What was William Frederick Cody better known as?|Buffalo Bill|Billy the Kid|Wild Bill Hickok|Pawnee Bill
What was Manfred von Richthofen's nickname?|The Red Baron|The High Flying Ace|The Blue Serpent|The Germany Gunner
Who was the first president of the United States?|George Washington|James Madison|Thomas Jefferson|James K. Polk
King Henry VIII was the second monarch of which European royal house?|Tudor|York|Stuart|Lancaster
In what year did the Wall Street Crash take place?|1929|1932|1930|1925
What year did the Titanic sink?|1912|1930|1917|1941
A collection of Sanskrit hymns and verses known as the Vedas are sacred texts in what religion?|Hinduism|Judaism|Islam|Buddhism
What was the first sport to have been played on the moon?|Golf|Football|Tennis|Soccer
What was the official German currency until 2002?|Mark|Frank|Pound sterling|Reichtoken
What color is a Steller's Jay?|blue and black|blue and grey|blue and white|grey and black
Which is the national animal of India?|Tiger|Lion|Horse|Camel
What colour is the female blackbird?|Brown|Black|White|Yellow
Which breed of dog is traditionally associated with firefighters?|Dalmatians|German Shepherd|Great Dane|Mastiff
Hippocampus is the Latin name for which marine creature?|Seahorse|Dolphin|Whale|Octopus
What is the scientific name for modern day humans?|Homo Sapiens|Homo Ergaster|Homo Erectus|Homo Neanderthalensis
What do you call a baby bat?|Pup|Cub|Chick|Kid
What is the name of a rabbit's abode?|Burrow|Nest|Den|Dray
Wombats are native to which Country?|Australia|New Zealand|Papua New Guinea|Palau
How many legs do butterflies have?|6|2|4|0
What is the fastest land animal?|Cheetah|Lion|Thomson's Gazelle|Pronghorn Antelope
Which class of animals are newts members of?|Amphibian|Fish|Reptiles|Mammals
What is the collective noun for bears?|Sloth|Drove|Tribe|Husk
Cashmere is the wool from which kind of animal?|Goat|Sheep|Camel|Llama
A carnivorous animal eats flesh, what does a nucivorous animal eat?|Nuts|Nothing|Fruit|Seaweed
What is the scientific name of the Common Chimpanzee?|Pan troglodytes|Gorilla gorilla|Pan paniscus|Panthera leo
The now extinct species "Thylacine" was native to where?|Tasmania, Australia|Baluchistan, Pakistan|Wallachia, Romania|Oregon, United States
What is the fastest animal?|Peregrine Falcon|Golden Eagle|Cheetah|Horsefly
What are the scales on all snakes and most lizards are made of?|Keratin|Ecdysis|Epidermis|Ankyloglossia
What type of animal is a natterjack?|Toad|Bird|Fish|Insect
Which dog breed is named after a region in Croatia|Dalmatian|Pekingnese|Chihuahua|Pomeranian
What is the scientific name for the "Polar Bear"?|Ursus Maritimus|Polar Bear|Ursus Spelaeus|Ursus Arctos
What is the name of the family that the domestic cat is a member of?|Felidae|Felinae|Felis|Cat
What are rhino's horn made of?|Keratin|Bone|Ivory|Skin
What is the collective noun for rats?|Mischief|Pack|Race|Drift
The Los Angeles Dodgers were originally from what U.S. city?|Brooklyn|Las Vegas|Boston|Seattle
Who is often called "the Maestro" in the men's tennis circuit?|Roger Federer|Bill Tilden|Boris Becker|Pete Sampras
Which country produced football players such as Cafu, Roberto Carlos and Pelé?|Brazil|Argentina|Portugal|Spain
In bowling, what is the term used for getting three consecutive strikes?|Turkey|Flamingo|Birdie|Eagle
Which boxer was banned for taking a bite out of Evander Holyfield's ear in 1997?|Mike Tyson|Roy Jones Jr.|Evander Holyfield|Lennox Lewis
How many soccer players should be on the field at the same time?|22|20|24|26
The UEFA Champions League is an annual club football competition featuring clubs from which continent?|Europe|South America|Africa|Asia
What cricketing term denotes a batsman being dismissed with a score of zero?|Duck|Bye|Beamer|Carry
What city did the Lakers represent before relocating to Los Angeles?|Minneapolis|Philadelphia|Chicago|San Francisco
Which English guitarist has the nickname "Slowhand"?|Eric Clapton|Mark Knopfler|Jeff Beck|Jimmy Page
How many members are there in the band Nirvana?|Three|Two|Four|Five
Which 80s band is fronted by singer/guitarist Robert Smith?|The Cure|The Smiths|Echo & the Bunnymen|New Order
What kind of instrument is a "Mandolin"?|String|Brass|Percussion|Woodwind
The "K" in "K-Pop" stands for which word?|Korean|Kenyan|Kazakhstan|Kuwaiti
In an orchestra, what is the lowest member of the brass family?|Tuba|Trombone|Contrabass|Bassoon
From which country did the song "Gangnam Style" originate from?|South Korea|Japan|North Korea|China
"Hallelujah" is a song written by which Canadian recording artist?|Leonard Cohen|Kory Lefkowits|Ryan Letourneau|Justin Bieber
The tuba is a part of which musical family?|Brass|Percussion|Strings|Woodwind
Brian May was the guitarist for which band?|Queen|Pink Floyd|Rolling Stones|The Doors
What is the real name of American rapper Eminem, also known as Slim Shady?|Marshall Mathers|Calvin Broadus|Shawn Carter|Nasir Jones
Which band released songs suchs as "Rio", "Girls on Film", and "The Reflex"?|Duran Duran|The Cure|New Order|Depeche Mode
Which European capital city gives its name to a 1981 song by Ultravox?|Vienna|Berlin|Paris|Brussels
In what film was the Michael Jackson song "Will You Be There" featured?|Free Willy|Sleepless in Seattle|Men in Black|Bad Boys
Rick Astley's hit song "Never Gonna Give You Up" was released in what year?|1987|1985|1986|1988
Which city is the American singer "Pitbull" from?|Miami|Kodiak|St. Louis|Boston
Which Beatle led the way across the zebra crossing on the Abbey Road album cover?|John|Paul|George|Ringo
'We Built This City' was a number one hit for which American rock band in 1985?|Starship|Kansas|Jefferson Airplane|Aerosmith
What's the most common time signature for rock songs?|4/4|1/2|8/12|2/4
According to a Beatles song, who kept her face in a jar by the door?|Eleanor Rigby|Loretta Martin|Molly Jones|Lady Madonna
Who directed Marvel's Avengers Endgame?|The Russo Brothers|Zack Synder|Josh Whedon|Kevin Feige
Who plays protagonist Ethan Hunt in the "Mission: Impossible" film-series?|Tom Cruise|Johnny Depp|Sean Connery|Pierce Brosnan
What was the first feature-length computer-animated movie?|Toy Story|Tron|Lion king|101 Dalmatians
In the movie "V for Vendetta," what is the date that masked vigilante "V" urges people to remember?|November 5th|November 6th|November 4th|September 5th
What was the title of the first Bond movie, released in 1962?|Dr. No|From Russia with Love|Goldfinger|Thunderball
Which Batman villain is Mark Hamill known for having voiced?|The Joker|Two-Face|Bane|Hush
"The first rule is: you don't talk about it" is a reference to which movie?|Fight Club|The Island|Unthinkable|American Pie
What is the oldest Disney film?|Snow White and the Seven Dwarfs|Pinocchio|Dumbo|Fantasia
What breed of dog was Marley in the film "Marley & Me" (2008)?|Labrador Retriever|Golden Retriever|Dalmatian|Shiba Inu
Velma Kelly and Roxie Hart are the protagonists of which Oscar winning movie?|Chicago|Dreamgirls|Cabaret|All That Jazz
What is the name of the dog that played Toto in the 1939 film "The Wizard of Oz"?|Terry|Tommy|Teddy|Toto
Which actor played the main character in the 1990 film "Edward Scissorhands"?|Johnny Depp|Clint Eastwood|Leonardo DiCaprio|Ben Stiller
In which movie does Robin Williams' character have to disguise themselves into a woman?|Mrs. Doubtfire|Old Dogs|Jumanji|Awakenings
In what movie does Eddie Murphy swap identities with Dan Aykroyd?|Trading Places|Ghostbusters|Coming to America|The Blues Brothers
Which former Star Trek actor directed Three Men and a Baby (1987)?|Leonard Nimoy|William Shatner|George Takei|James Doohan
Which stand-up comedian voiced the talking parrot "Iago" in Disney's 1992 adaptation of Aladdin?|Gilbert Gottfried|Robin Williams|Pauly Shore|Jonathan Freeman
Who painted the Sistine Chapel?|Michelangelo|Leonardo da Vinci|Pablo Picasso|Raphael
Who painted the Mona Lisa?|Leonardo da Vinci|Pablo Picasso|Vincent van Gogh|Michelangelo
Which artist painted the late 15th century mural 'The Last Supper'?|Leonardo da Vinci|Piero della Francesca|Paolo Uccello|Luca Pacioli
Who painted The Starry Night?|Vincent van Gogh|Pablo Picasso|Leonardo da Vinci|Michelangelo
Who sculpted the statue of David?|Michelangelo|Gian Lorenzo Bernini|Auguste Rodin|Donatello
What is the name of the Japanese art of folding paper into decorative shapes and figures?|Origami|Sumi-e|Ukiyo-e|Haiku
Who painted "Swans Reflecting Elephants", "Sleep", and "The Persistence of Memory"?|Salvador Dali|Jackson Pollock|Vincent van Gogh|Edgar Degas
What is a fundamental element of the Gothic style of architecture?|pointed arch|coffered ceilings|façades surmounted by a pediment|internal frescoes
What weak point of Achilles was exploited by the Trojan prince, Paris?|Heel|Neck|Back|Calf
What mythological creatures have women's faces and vultures' bodies?|Harpies|Mermaids|Nymph|Lilith
What mythology did the god "Apollo" come from?|Greek and Roman|Roman and Spanish|Greek and Chinese|Greek, Roman and Norse
The Nike apparel and footwear brand takes its name from the Greek goddess of what?|Victory|Courage|Strength|Honor
Who was the King of Gods in Ancient Greek mythology?|Zeus|Apollo|Hermes|Poseidon
In Greek mythology, who is the god of wine?|Dionysus|Hephaestus|Demeter|Apollo`,
smart: `
The human right lung has how many lobes?|3|4|2|1
A positron is an antiparticle of a what?|Electron|Neutron|Proton|Photon
Which Swiss psychologist is synonymous with the concepts of introvert and extrovert personalities?|Carl Jung|Jean Piaget|Alice Miller|Hermann Rorschach
Which desert is the only desert in the world where the "Saguaro" cactus grows indigenously?|The Sonoran Desert|The Gobi Desert|The Yuma Desert|The Arabian Desert
On the periodic table of elements, what is the symbol for Tin?|Sn|Ti|Ni|Na
Along with Oxygen, which element is primarily responsible for the sky appearing blue?|Nitrogen|Helium|Carbon|Hydrogen
To the nearest minute, how long does it take for light to travel from the Sun to the Earth?|8 Minutes|6 Minutes|2 Minutes|12 Minutes
Tetsuya Fujita was a scientist that developed the scale for which natural disaster?|Tornadoes|Hurricanes|Earthquakes|Volcanoes
What are human nails made of?|Keratin|Bone|Chitin|Calcium
At what temperature does water boil?|212°F|200°F|181°F|178°F
Which psychological term refers to the stress of holding contrasting beliefs?|Cognitive Dissonance|Flip-Flop Syndrome|Split-Brain|Blind Sight
What do you study if you are studying entomology?|Insects|Humans|the Brain|Fish
What is the lowest layer of the Earth's atmosphere named?|Troposphere|Stratosphere|Mesosphere|Thermosphere
Who made the discovery of X-rays?|Wilhelm Conrad Röntgen|Thomas Alva Edison|James Watt|Albert Einstein
What is the chemical symbol for lead?|Pb|Ld|Le|Pm
What is the unit of electrical capacitance?|Farad|Gauss|Henry|Watt
Which element has the atomic number of 7?|Nitrogen|Oxygen|Hydrogen|Neon
What was the first living creature in space?|Fruit Flies|Monkey|Dog|Mouse
Myopia is the scientific term for which condition?|Shortsightedness|Farsightedness|Double Vision|Clouded Vision
What mineral has the lowest number on the Mohs scale?|Talc|Quartz|Diamond|Gypsum
The Sun consists of mostly which two elements?|Hydrogen & Helium|Hydrogen & Nitrogen|Carbon & Nitrogen|Carbon & Helium
What is the medical term for low blood sugar?|Hypoglycemia|Hypothyroidism|Hypothermia|Hypoxia
Deuterium is an isotope of which element?|Hydrogen|Nitrogen|Helium|Neon
Where did the dog breed "Chihuahua" originate?|Mexico|France|Spain|Russia
How many baby/milk teeth does a human child have in total?|20|10|15|25
What is the chemical formula for ammonia?|NH3|CO2|NO3|CH4
Au on the Periodic Table refers to which element?|Gold|Silver|Oxygen|Nickel
About how old is Earth?|4.5 Billion Years|3.5 Billion Years|2.5 Billion Years|5.5 Billion Years
Who developed the first successful polio vaccine in the 1950s?|Jonas Salk|John F. Enders|Thomas Weller|Frederick Robbins
How many degrees Fahrenheit is 100 degrees Celsius?|212|326|100|451
The moons, Miranda, Ariel, Umbriel, Titania and Oberon orbit which planet?|Uranus|Jupiter|Venus|Neptune
In aeronautics, flaps and slats are used to control what on an aircraft?|Lift|Thrust|Drag|Weight
The "Tibia" is found in which part of the body?|Leg|Arm|Hand|Head
Which planet did the "Viking 1" spacecraft send surface images of, starting in 1976?|Mars|Saturn|Jupiter|Venus
How old is the universe?|13.8 Billion Years|4.5 Billion Years|7.9 Billion Years|16.2 Billion Years
Approximately what percentage of Earth's atmosphere is Oxygen?|21%|54%|78%|7%
Which chemical element has the lowest boiling point?|Helium|Hydrogen|Neon|Nitrogen
Which continent do sweet potatoes originally come from?|South America|Asia|Africa|Europe
What polymer is used to make CDs, safety goggles and riot shields?|Polycarbonate|Rubber|Nylon|Bakelite
A lion brandishing a sword is depicted on the national flag of which country?|Sri Lanka|Albania|Zambia|Moldova
How many timezones does Russia have?|11|6|24|16
What is the capital of Cyprus?|Nicosia|Paphos|Limassol|Larnaca
What is the smallest country in South America by area?|Suriname|Brazil|Uruguay|Chile
Which English county will you find the University of East Anglia?|Norfolk|Suffolk|Essex|Cambridgeshire
The Japanese district Akihabara is also known by what nickname?|Electric Town|Moon Walk River|Otaku Central|Big Eyes
What is the largest Muslim country in the world?|Indonesia|Pakistan|Saudi Arabia|Iran
In which English county is Stonehenge?|Wiltshire|Somerset|Cumbria|Herefordshire
How many countries are larger than Australia?|5|4|3|6
The World Health Organization headquarters is located in which European country?|Switzerland|United Kingdom|France|Belgium
How many countries are inside the United Kingdom?|Four|Two|Three|One
What is the capital of British Columbia, Canada?|Victoria|Vancouver|Hope|Kelowna
Montreal is in which Canadian province?|Quebec|Ontario|Nova Scotia|Alberta
Which stretch of water connects the Atlantic Ocean to the Mediterranean Sea?|Strait of Gibraltar|Gibraltar Way|Spanish Straits|Channelle de Tangiers
The land of Gotland is located in which European country?|Sweden|Denmark|Norway|Germany
What is the capital city of the U.S. state of Texas?|Austin|Dallas|Houston|San Antonio
Which state of the United States is the smallest?|Rhode Island|Maine|Vermont|Massachusetts
What is the official language of Bhutan?|Dzongkha|Ladakhi|Karen|Groma
Which one of these countries borders with Poland?|Lithuania|France|Norway|Netherlands
Where are the Nazca Lines located?|Peru|Brazil|Colombia|Ecuador
What is the capital city of Slovenia?|Ljubljana|Maribor|Velenje|Trbovlje
What is the capital of Brazil?|Brasilia|Rio de Janeiro|Sao Paolo|Curitiba
How many states are in Australia?|6|7|8|5
What's the first National Park designated in the United States?|Yellowstone|Sequoia|Yosemite|Rocky Mountain
What is the capital of Slovakia?|Bratislava|Sofia|Ljubljana|Sarajevo
What African country has Portuguese as its official language?|Mozambique|Botswana|Gabon|Togo
How many counties in the Republic of Ireland.|26|32|28|30
Which is the largest city in Morocco?|Casablanca|Rabat|Fes|Sale
How many provinces are in the Netherlands?|12|14|10|13
How many rivers are in Saudi Arabia?|0|1|2|3
What Texas city is nicknamed "The Yellow Rose of Texas"?|Amarillo|Corpus Christi|Frisco|Houston
The White Cliffs of Dover is located in which country?|United Kingdom|United States|Netherlands|Sweden
Where is the world's oldest still operational space launch facility located?|Kazakhstan|Russia|Iran|United States
Where is the Volga River?|Russia|Bulgaria|India|Sweden
Which is the world's longest river?|Nile|Missouri|Amazon|Yangtze
What is the capital of Peru?|Lima|Santiago|Montevideo|Buenos Aires
Which is the largest of these 4 islands?|Borneo|Great Britain|Cuba|Madagascar
How many independent countries are there within the continent of South America?|12|8|9|10
What is the capital of Lithuania?|Vilnius|Tallinn|Helsinki|Riga
What mountain range lines the border between Spain and France?|Pyrenees|Alps|Carpathians|Urals
Which German city is located on the River Isar?|Munich|Berlin|Hamburg|Dortmund
Kuala Lumpur is the capital of which country?|Malaysia|Indonesia|Singapore|Thailand
What is the capital of Ecuador?|Quito|Bogota|Santiago|Santa Fé
What is the capital of the US state Nevada?|Carson City|Las Vegas|Henderson|Reno
Frankenmuth, a US city nicknamed "Little Bavaria", is located in what state?|Michigan|Pennsylvania|Kentucky|Virginia
What is the capital of Greenland?|Nuuk|Sisimiut|Narsaq|Maniitsoq
On which continent is the country of Angola located?|Africa|South America|Europe|Asia
What is the capital of Australia?|Canberra|Sydney|Melbourne|Brisbane
What is the capital of Vietnam?|Hanoi|Da Nang|Hai Phong|Ho Chi Minh City
What is the name of the capital of Turkey?|Ankara|Istanbul|Izmir|Bursa
The Gambia is a nation found on which continent?|Africa|Asia|South America|Europe
Which Oceanian nation is known in Māori as Aotearoa?|New Zealand|Australia|Solomon Islands|New Caledonia
In Washington, D.C. what does the "C" stand for?|Columbia|Caledonia|Corinthia|City
Where is the ancient city of Petra located?|Jordan|Egypt|Israel|Italy
Lake Titicaca is located between which two nations?|Peru and Bolivia|Kenya and Uganda|Mexico and the United States|India and Bangladesh
The historical city Timbuktu is located in which West African country?|Mali|Senegal|Niger|Burkina Faso
Which city is the capital of Switzerland?|Bern|Zürich|Frankfurt|Wien
Eritrea, which became the 182nd member of the UN in 1993, is in the continent of?|Africa|Europe|Asia|South America
What is the only country in the world with a flag that doesn't have four right angles?|Nepal|Panama|Angola|Egypt
What is the capital of Estonia?|Tallinn|Helsinki|Tartu|Riga
Bikini Atoll is in which country?|Marshall Islands|Fiji|Christmas Islands|Bahamas
What is the capital of Seychelles?|Victoria|Luanda|N'Djamena|Tripoli
What is the largest lake in the African continent?|Lake Victoria|Lake Tanganyika|Lake Malawi|Lake Turkana
What is the capital of Belarus?|Minsk|Warsaw|Kiev|Vilnius
Which country has three capital cities?|South Africa|Somalia|China|United Kingdom
Broome is a town in which state of Australia?|Western Australia|Northern Territory|South Australia|Tasmania
What is the only nation that borders both Uruguay and Venezuela?|Brazil|Mexico|Chile|Panama
What is the longest river in Europe?|Volga|Danube|Rhine|Thames
What is the capital of Chile?|Santiago|Valparaíso|Copiapó|Antofagasta
Colchester Overpass, otherwise known as "Bunny Man Bridge", is located where?|Fairfax County, Virginia|Medford, Oregon|Braxton County, Virgina|Lemon Grove, California
The Pyrenees mountains are located on the border of which two countries?|France and Spain|Italy and Switzerland|Norway and Sweden|Russia and Ukraine
What is the capital of the State of Washington, United States?|Olympia|Washington D.C.|Seattle|Yukon
What is the capital of the U.S. state Texas?|Austin|Dallas|Santa Fe|Houston
The towns of Brugelette, Arlon and Ath are located in which country?|Belgium|Andorra|France|Luxembourg
What tiny principality lies between Spain and France?|Andorra|Liechtenstein|Monaco|San Marino
The Principality of Sealand is an unrecognized micronation off the coast of what country?|The United Kingdom|Japan|Austrailia|Argentina
What continent is the country Lesotho in?|Africa|Asia|South America|Europe
How many countries share a land border with Luxembourg?|3|4|2|5
What is the busiest port in Europe?|Port of Rotterdam|Port of Antwerp|Port of Hamburg|Port of Amsterdam
What is the largest non-continental island in the world?|Greenland|New Guinea|Borneo|Madagascar
The formerly East-Prussian city of Königsberg is known as which Russian City today?|Kaliningrad|Kazan|Kursk|Krasnodar
Which two modern-day countries used to be known as the region of Rhodesia between the 1890s and 1980?|Zambia & Zimbabwe|Togo & Benin|Lesotho & Swaziland|Rwanda & Burundi
What is the northernmost human settlement with year round inhabitants?|Alert, Canada|Nagurskoye, Russia|McMurdo Station, Antarctica|Honningsvåg, Norway
Which country has the abbreviation "CH"?|Switzerland|China|Canada|No Country
Who was the first mammal successfully launched into Earth's orbit?|Laika, the dog|Ham, the chimpanzee|Baker, the monkey|Belka, the dog
The crown of the Empire State Building was originally built for what purpose?|Airship Dock|Lightning Rod|Antennae|Flag Pole
Which Apollo mission was the last one in NASA's Apollo program?|Apollo 17|Apollo 13|Apollo 11|Apollo 15
What is the oldest US state?|Delaware|Rhode Island|Maine|Virginia
Who was the only US President to be elected four times?|Franklin Roosevelt|Theodore Roosevelt|George Washington|Abraham Lincoln
Who was the first explorer to sail to North America?|Leif Erikson|Christopher Columbus|Amerigo Vespucci|Ferdinand Magellan
What was the name of the first permanent English settlement in America?|Jamestown|New York|St. John's|Plymouth
Which Greek god was the god of the Sun?|Helios|Zeus|Hades|Poseidon
Who was the main developer of the Suez Canal?|Ferdinand de Lesseps|Louis-Eugène Cavaignac|John Milton|Johann Lukas von Hildebrandt
What was Genghis Khan's real name?|Temüjin|Möngke|Ögedei|Temür
Which of his six wives was Henry VIII married to the longest?|Catherine of Aragon|Anne Boleyn|Jane Seymour|Catherine Parr
Which British monarch was also known as "William of Orange"?|William III|William I|William II|William IV
In what year did William the Conqueror take control of England?|1066|1123|1205|901
When did Norway become free from Sweden?|1905|1925|1814|1834
When did Jamaica receive its independence from England?|1962|1492|1963|1987
In what year was the famous 45 foot tall Hollywood sign first erected?|1923|1903|1913|1933
Which country gifted the Statue of Liberty to the United States of America?|France|Spain|England|Germany
The seed drill was invented by which British inventor?|Jethro Tull|Charles Babbage|Isaac Newton|J.J Thomson
When Christopher Columbus sailed to America, what was the first region he arrived in?|The Bahamas Archipelago|Florida|Isthmus of Panama|Nicaragua
When did the British hand-over sovereignty of Hong Kong back to China?|1997|1999|1841|1900
When did construction of the Suez Canal finish?|1869|1859|1860|1850
Who is believed to have been the first European to 'discover' the land of New Zealand?|Abel Tasman|Christopher Columbus|Jeanne Baré|John Cabot
Who was the first wife of King Henry VIII?|Catherine of Aragon|Jane Seymour|Anne Boleyn|Anne of Cleves
Which Roman Emperor led the Roman Empire to reach its maximum territorial extent?|Trajan|Julius Caesar|Claudius|Constantine the Great
Who was the first emperor of Rome?|Augustus|Julius Caesar|Pompey Magnus|Claudius
The creator of the Enigma Cypher and Machine was of what nationality?|German|American|British|Polish
How did the Vikings call their short-lived colony in today's Canada?|Vínland|Føroyar|Hålogaland|Skåne
When did O, Canada officially become the national anthem?|1980|1950|1920|1880
What number does the Roman numeral "D" stand for?|500|100|1000|50
What nationality was sultan Saladin?|Kurdish|Arab|Egyptian|Syrian
How many times was Albert Einstein married in his lifetime?|Twice|Five|Thrice|Once
In which one of these cities did the Great Stink of 1858 occur?|London|Berlin|New York|Moscow
Hel was the daughter of which Norse Mythological figure?|Loki|Thor|Odin|Balder
Who is the father of Icarus, who flew too close to the sun?|Daedalus|Minos|Perseus|Zeus
Who was the Roman god of fire?|Vulcan|Apollo|Jupiter|Mercury
In Norse Mythology, what is the name of the symbol commonly referred to as the "Tree of Life"?|Yggdrasil|Ymir|Tree of the Earth|Odin's Roots
According to Japanese folklore, what is the favorite food of the Kappa.|Cucumbers|Kabocha|Nasu|Soba
The Maori hold that which island nation was founded by Kupe, who discovered it under a long white cloud?|New Zealand|Vanuatu|Fiji|Hawaii
A minotaur is half human half what?|Bull|Cow|Horse|Eagle
Who is the God Loki's son?|Fenrir|Odin|Hel|Sigyn
In African mythology, Anansi is a trickster and storyteller who takes the shape of which animal?|Spider|Wild dog|Monkey|Crocodile
In Greek mythology, Persephone must return to the underworld because she had eaten what kind of seeds?|Pomegranate|Sunflower|Orange|Fig`,
};
for (const k in D.QUIZ_MORE) for (const l of D.QUIZ_MORE[k].trim().split('\n')) { const a = l.split('|'); D.QUIZ[k].push([a[0], a.slice(1), 0]); }
})();
