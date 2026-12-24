// Question bank. In every entry the FIRST answer is the right one; answers are shuffled at play time.
(function (global) {
  'use strict';

  const trivia = [
    // easy, little-kid friendly
    { q: 'What color is Santa\'s suit?', a: ['Red', 'Green', 'Blue', 'Purple'] },
    { q: 'Which reindeer has a shiny red nose?', a: ['Rudolph', 'Dasher', 'Comet', 'Blitzen'] },
    { q: 'Where does Santa live?', a: ['The North Pole', 'The South Pole', 'The Moon', 'The Beach'] },
    { q: 'What do people leave out for Santa on Christmas Eve?', a: ['Cookies and milk', 'Pizza and juice', 'Soup and crackers', 'Popcorn'] },
    { q: 'What do Santa\'s elves make in the workshop?', a: ['Toys', 'Pizzas', 'Snowmen', 'Shoes'] },
    { q: 'What do naughty children get in their stocking?', a: ['Coal', 'Broccoli', 'Socks', 'Homework'] },
    { q: 'What color is the Grinch?', a: ['Green', 'Red', 'Purple', 'Orange'] },
    { q: 'What are the colors of a candy cane?', a: ['Red and white', 'Green and gold', 'Blue and silver', 'Pink and purple'] },
    { q: 'What is the name of the snowman in Frozen?', a: ['Olaf', 'Sven', 'Frosty', 'Hans'] },
    { q: 'In Frozen, what kind of animal is Sven?', a: ['A reindeer', 'A moose', 'A horse', 'A dog'] },
    { q: 'What do you usually put on top of a Christmas tree?', a: ['A star or angel', 'A sock', 'A pumpkin', 'A teddy bear'] },
    { q: 'How many points does a snowflake usually have?', a: ['6', '5', '8', '4'] },
    { q: 'What is the name of the Grinch\'s dog?', a: ['Max', 'Buddy', 'Rex', 'Spot'] },
    { q: 'What is the name of the town where the Whos live?', a: ['Whoville', 'Snowtown', 'Grinchburg', 'Merryvale'] },
    { q: 'What is Santa\'s sleigh pulled by?', a: ['Reindeer', 'Horses', 'Penguins', 'Polar bears'] },
    { q: 'What shape are gingerbread cookies most famous for?', a: ['A little man', 'A star', 'A heart', 'A fish'] },
    { q: 'Where are Christmas stockings traditionally hung?', a: ['By the fireplace', 'On the fridge', 'In the bathtub', 'On the roof'] },
    { q: '"All I Want for Christmas Is ___"?', a: ['You', 'Snow', 'A Puppy', 'Pizza'] },
    { q: 'In the song, Santa is making a list and checking it how many times?', a: ['Twice', 'Once', 'Three times', 'Ten times'] },
    { q: 'In "Jingle Bells", what kind of sleigh is it?', a: ['A one-horse open sleigh', 'A two-horse red sleigh', 'A rocket sleigh', 'A golden sleigh'] },
    { q: 'What month is Christmas in?', a: ['December', 'November', 'January', 'July'] },

    // medium
    { q: 'How many reindeer pull Santa\'s sleigh, counting Rudolph?', a: ['9', '8', '12', '6'] },
    { q: 'Which of these is NOT one of Santa\'s reindeer?', a: ['Rover', 'Prancer', 'Vixen', 'Cupid'] },
    { q: 'What plant are people meant to kiss under?', a: ['Mistletoe', 'Holly', 'Ivy', 'Poinsettia'] },
    { q: 'In "The Twelve Days of Christmas", what comes on the first day?', a: ['A partridge in a pear tree', 'Two turtle doves', 'Five gold rings', 'A golden goose'] },
    { q: 'In "The Twelve Days of Christmas", how many gold rings are there?', a: ['Five', 'Three', 'Seven', 'Twelve'] },
    { q: 'In "The Twelve Days of Christmas", what comes on the fourth day?', a: ['Four calling birds', 'Four swans a-swimming', 'Four drummers drumming', 'Four golden geese'] },
    { q: 'In Home Alone, where is Kevin\'s family flying when they leave him behind?', a: ['Paris', 'London', 'Rome', 'Hawaii'] },
    { q: 'In Home Alone, what do the two burglars call themselves?', a: ['The Wet Bandits', 'The Sticky Robbers', 'The Snow Crooks', 'The Night Thieves'] },
    { q: 'In the movie Elf, what are the four main food groups of elves?', a: ['Candy, candy canes, candy corn and syrup', 'Cookies, milk, cake and pie', 'Gingerbread, cocoa, fudge and toffee', 'Pizza, pasta, popcorn and pudding'] },
    { q: 'In the movie Elf, which building does Buddy\'s dad work in?', a: ['The Empire State Building', 'The Statue of Liberty', 'The White House', 'A toy factory'] },
    { q: 'In The Polar Express, what is the first gift of Christmas?', a: ['A sleigh bell', 'A teddy bear', 'A train ticket', 'A snow globe'] },
    { q: 'What mountain does the Grinch live on?', a: ['Mount Crumpit', 'Mount Snowmore', 'Mount Whoville', 'Mount Grumble'] },
    { q: 'What does "Feliz Navidad" mean?', a: ['Merry Christmas', 'Happy New Year', 'Silent Night', 'Let it snow'] },
    { q: 'How do you say "Merry Christmas" in French?', a: ['Joyeux Noël', 'Feliz Navidad', 'Frohe Weihnachten', 'Buon Natale'] },
    { q: 'Which ballet features the Sugar Plum Fairy?', a: ['The Nutcracker', 'Swan Lake', 'Cinderella', 'Sleeping Beauty'] },
    { q: 'What is Santa usually called in the UK?', a: ['Father Christmas', 'Saint Snow', 'Old Winter', 'Papa Noel'] },
    { q: 'Which day is Boxing Day?', a: ['December 26th', 'December 24th', 'January 1st', 'December 31st'] },
    { q: 'What is usually inside a Christmas cracker?', a: ['A paper crown, a joke and a small toy', 'A candy cane and a candle', 'A real firework', 'A Christmas card'] },
    { q: 'Which red Christmas plant comes from Mexico?', a: ['Poinsettia', 'Holly', 'Mistletoe', 'Ivy'] },

    // harder, for the grown-ups
    { q: 'Who wrote "A Christmas Carol"?', a: ['Charles Dickens', 'Mark Twain', 'Dr. Seuss', 'Jane Austen'] },
    { q: 'How many ghosts visit Scrooge after Jacob Marley?', a: ['3', '2', '4', '5'] },
    { q: 'What was the name of Scrooge\'s dead business partner?', a: ['Jacob Marley', 'Bob Cratchit', 'Tiny Tim', 'Mr. Fezziwig'] },
    { q: 'Who composed the music for The Nutcracker?', a: ['Tchaikovsky', 'Mozart', 'Beethoven', 'Bach'] },
    { q: 'Which country is known for eating KFC as a Christmas tradition?', a: ['Japan', 'Brazil', 'Norway', 'Egypt'] },
    { q: 'Which country started the tradition of the decorated Christmas tree?', a: ['Germany', 'France', 'Canada', 'Australia'] },
    { q: 'Which singer had the huge hit "White Christmas"?', a: ['Bing Crosby', 'Elvis Presley', 'Frank Sinatra', 'Dean Martin'] },
    { q: 'What is traditionally hidden in a Christmas pudding for good luck?', a: ['A coin', 'A ring', 'A button', 'A key'] },
    { q: 'In "Rudolph the Red-Nosed Reindeer" (1964), who is Rudolph\'s dad?', a: ['Donner', 'Dasher', 'Comet', 'Blitzen'] },
    { q: 'How many gifts are given in total in "The Twelve Days of Christmas"?', a: ['364', '78', '144', '12'] },
    { q: 'What is the name of Ebenezer Scrooge\'s clerk?', a: ['Bob Cratchit', 'Jacob Marley', 'Fred', 'Mr. Fezziwig'] },
    { q: 'What were the first Christmas tree lights before electric bulbs?', a: ['Candles', 'Glow worms', 'Oil lamps', 'Fireflies in jars'] },
  ];

  // Emoji guess: guess the Christmas movie or song.
  const emoji = [
    { e: '🏠😱👦✈️', a: ['Home Alone', 'Elf', 'The Santa Clause', 'Jingle All the Way'] },
    { e: '🧝🗽🍝', a: ['Elf', 'Home Alone', 'The Grinch', 'Frozen'] },
    { e: '🚂❄️🎅🎫', a: ['The Polar Express', 'Elf', 'Arthur Christmas', 'Klaus'] },
    { e: '💚😠🎄🐕', a: ['How the Grinch Stole Christmas', 'Shrek', 'Elf', 'The Nutcracker'] },
    { e: '❄️👸⛄👸', a: ['Frozen', 'Cinderella', 'Snow White', 'Brave'] },
    { e: '💀🎃🎄', a: ['The Nightmare Before Christmas', 'A Christmas Carol', 'Hocus Pocus', 'Coco'] },
    { e: '👻👻👻💰👴', a: ['A Christmas Carol', 'Casper', 'Home Alone', 'The Polar Express'] },
    { e: '🥜💂🎶👸', a: ['The Nutcracker', 'Swan Lake', 'Toy Story', 'Pinocchio'] },
    { e: '🎅📜🧔', a: ['The Santa Clause', 'Elf', 'Miracle on 34th Street', 'Bad Santa'] },
    { e: '🦌🔴👃', a: ['Rudolph the Red-Nosed Reindeer', 'Frosty the Snowman', 'Jingle Bells', 'Deck the Halls'] },
    { e: '🔔🔔🔔🛷', a: ['Jingle Bells', 'Silent Night', 'Let It Snow', 'Frosty the Snowman'] },
    { e: '🌙🤫✨', a: ['Silent Night', 'Jingle Bells', 'Joy to the World', 'White Christmas'] },
    { e: '⛄🎩✨', a: ['Frosty the Snowman', 'Rudolph the Red-Nosed Reindeer', 'Let It Snow', 'Winter Wonderland'] },
    { e: '🤍🎄', a: ['White Christmas', 'Blue Christmas', 'O Christmas Tree', 'Silent Night'] },
    { e: '🎅🏃‍♂️🏙️', a: ['Santa Claus Is Comin\' to Town', 'Here Comes Santa Claus', 'Jingle Bells', 'Up on the Housetop'] },
    { e: '🎄💃🕺🎶', a: ['Rockin\' Around the Christmas Tree', 'O Christmas Tree', 'Deck the Halls', 'Feliz Navidad'] },
    { e: '🔔🎸🤘', a: ['Jingle Bell Rock', 'Rockin\' Around the Christmas Tree', 'Silent Night', 'Little Drummer Boy'] },
    { e: '👵🦌💥', a: ['Grandma Got Run Over by a Reindeer', 'Rudolph the Red-Nosed Reindeer', 'Frosty the Snowman', 'Last Christmas'] },
    { e: '❄️❄️❄️', a: ['Let It Snow', 'White Christmas', 'Frosty the Snowman', 'Silent Night'] },
    { e: '👦🥁🎶', a: ['The Little Drummer Boy', 'Jingle Bell Rock', 'Deck the Halls', 'Up on the Housetop'] },
    { e: '👑👑👑⭐', a: ['We Three Kings', 'Joy to the World', 'Silent Night', 'O Holy Night'] },
    { e: '🌰🔥😋', a: ['The Christmas Song (Chestnuts Roasting…)', 'Let It Snow', 'Baby It\'s Cold Outside', 'Winter Wonderland'] },
    { e: '🌍😊🎶', a: ['Joy to the World', 'We Wish You a Merry Christmas', 'Silent Night', 'Feliz Navidad'] },
    { e: '😮🎄🌲', a: ['O Christmas Tree', 'Rockin\' Around the Christmas Tree', 'Deck the Halls', 'White Christmas'] },
    { e: '🏡🎄🙏', a: ['I\'ll Be Home for Christmas', 'Home Alone', 'Blue Christmas', 'Last Christmas'] },
    { e: '🛷🐎🔔⛄', a: ['Sleigh Ride', 'Jingle Bells', 'Frosty the Snowman', 'Winter Wonderland'] },
    { e: '🏛️🌿🌿🎶', a: ['Deck the Halls', 'O Christmas Tree', 'Here Comes Santa Claus', 'Joy to the World'] },
    { e: '🐭🤫🏠🌙🎅', a: ['\'Twas the Night Before Christmas', 'Silent Night', 'Home Alone', 'The Polar Express'] },
    { e: '👀💋🎅👩', a: ['I Saw Mommy Kissing Santa Claus', 'Santa Baby', 'Last Christmas', 'Here Comes Santa Claus'] },
    { e: '🎅🐶🐱🎁', a: ['Here Comes Santa Claus', 'Jingle Bells', 'Santa Baby', 'Feliz Navidad'] },
  ];

  // "Most likely to…": the answers are the players' names; whatever the family picks most is right.
  const likely = [
    'Who is most likely to fall asleep first on Christmas Day?',
    'Who is most likely to open a present before they\'re allowed?',
    'Who is most likely to eat the most cookies?',
    'Who is most likely to sing Christmas songs the loudest?',
    'Who is most likely to cry at a Christmas movie?',
    'Who is most likely to forget to buy a present?',
    'Who is most likely to wear an ugly Christmas sweater proudly?',
    'Who is most likely to be on Santa\'s naughty list?',
    'Who is most likely to burn the Christmas dinner?',
    'Who is most likely to stay in pajamas all day?',
    'Who is most likely to wake everyone up at 5am on Christmas morning?',
    'Who is most likely to shake every present to guess what it is?',
    'Who is most likely to win a snowball fight?',
    'Who is most likely to eat the last mince pie (or cookie)?',
    'Who is most likely to get tangled in the Christmas lights?',
    'Who is most likely to give the best presents?',
    'Who is most likely to secretly re-gift a present?',
    'Who is most likely to become one of Santa\'s elves?',
  ];

  // Used when a custom question needs extra wrong answers and there aren't enough players.
  const fillers = ['Santa', 'An elf', 'The dog', 'Rudolph', 'Nobody!', 'Frosty'];

  global.QB = { trivia, emoji, likely, fillers };
})(window);
