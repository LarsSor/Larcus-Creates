/*
  QUESTIONS FILE
  --------------
  Add your own questions to the `trivia` list below.
  Format:  { q: 'The question?', a: ['RIGHT answer', 'wrong', 'wrong', 'wrong'] }
  The FIRST answer is always the correct one. The game shuffles the order
  on screen, so don't worry about the right answer always being first.
  Math questions are made up automatically and get harder as you go.
*/
window.QUESTIONS = {
  trivia: [
    { q: 'What is the largest planet in our solar system?', a: ['Jupiter', 'Saturn', 'Neptune', 'Earth'] },
    { q: 'How many continents are there?', a: ['7', '5', '6', '8'] },
    { q: 'Which gas do plants take in from the air to make food?', a: ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'] },
    { q: 'What is the hardest natural mineral?', a: ['Diamond', 'Quartz', 'Granite', 'Iron'] },
    { q: 'What is the chemical symbol for gold?', a: ['Au', 'Ag', 'Go', 'Gd'] },
    { q: 'What is the chemical symbol for iron?', a: ['Fe', 'Ir', 'In', 'I'] },
    { q: 'Which planet is known as the Red Planet?', a: ['Mars', 'Venus', 'Mercury', 'Jupiter'] },
    { q: 'How many legs does a spider have?', a: ['8', '6', '10', '12'] },
    { q: 'At sea level, water boils at how many degrees Celsius?', a: ['100', '90', '120', '212'] },
    { q: 'What is the capital of Japan?', a: ['Tokyo', 'Kyoto', 'Osaka', 'Seoul'] },
    { q: 'What is the capital of Australia?', a: ['Canberra', 'Sydney', 'Melbourne', 'Perth'] },
    { q: 'What is the capital of Canada?', a: ['Ottawa', 'Toronto', 'Vancouver', 'Montreal'] },
    { q: 'What is the capital of Norway?', a: ['Oslo', 'Bergen', 'Stockholm', 'Copenhagen'] },
    { q: 'What is the capital of France?', a: ['Paris', 'Lyon', 'Marseille', 'Brussels'] },
    { q: 'Which ocean is the largest?', a: ['Pacific', 'Atlantic', 'Indian', 'Arctic'] },
    { q: 'What is the tallest mountain above sea level?', a: ['Mount Everest', 'K2', 'Kilimanjaro', 'Mont Blanc'] },
    { q: 'What is the outer layer of the Earth called?', a: ['Crust', 'Mantle', 'Outer core', 'Inner core'] },
    { q: "What is the Earth's inner core mostly made of?", a: ['Iron and nickel', 'Granite', 'Water', 'Gold'] },
    { q: 'What type of rock forms when lava cools?', a: ['Igneous', 'Sedimentary', 'Metamorphic', 'Fossil'] },
    { q: 'Marble is which type of rock?', a: ['Metamorphic', 'Igneous', 'Sedimentary', 'Volcanic'] },
    { q: 'Which is the softest mineral on the Mohs hardness scale?', a: ['Talc', 'Gypsum', 'Quartz', 'Calcite'] },
    { q: 'Which metal is a liquid at room temperature?', a: ['Mercury', 'Lead', 'Tin', 'Aluminum'] },
    { q: 'What do you call a scientist who studies rocks?', a: ['Geologist', 'Biologist', 'Astronomer', 'Meteorologist'] },
    { q: "What is the most common gas in Earth's air?", a: ['Nitrogen', 'Oxygen', 'Carbon dioxide', 'Argon'] },
    { q: 'How many bones does an adult human have?', a: ['206', '186', '212', '300'] },
    { q: 'What is the largest animal on Earth?', a: ['Blue whale', 'African elephant', 'Giraffe', 'Orca'] },
    { q: 'What is the fastest land animal?', a: ['Cheetah', 'Lion', 'Horse', 'Greyhound'] },
    { q: 'Who painted the Mona Lisa?', a: ['Leonardo da Vinci', 'Michelangelo', 'Raphael', 'Vincent van Gogh'] },
    { q: 'How many sides does a hexagon have?', a: ['6', '5', '7', '8'] },
    { q: 'Water freezes at how many degrees Fahrenheit?', a: ['32', '0', '10', '100'] },
    { q: 'Which planet has the biggest, brightest rings?', a: ['Saturn', 'Jupiter', 'Uranus', 'Mars'] },
    { q: 'What is the closest star to Earth?', a: ['The Sun', 'Proxima Centauri', 'Sirius', 'Polaris'] },
    { q: 'What is H2O?', a: ['Water', 'Salt', 'Hydrogen gas', 'Oxygen gas'] },
    { q: 'Which gemstone is red?', a: ['Ruby', 'Sapphire', 'Emerald', 'Amethyst'] },
    { q: 'Emerald is a green kind of which mineral?', a: ['Beryl', 'Quartz', 'Corundum', 'Feldspar'] },
    { q: 'Most beach sand is mainly made of which mineral?', a: ['Quartz', 'Talc', 'Gold', 'Mica'] },
    { q: 'In which country are the Pyramids of Giza?', a: ['Egypt', 'Mexico', 'Peru', 'Greece'] },
    { q: 'How many players does a soccer team have on the field?', a: ['11', '10', '9', '12'] },
    { q: 'Which is the largest country by area?', a: ['Russia', 'Canada', 'China', 'United States'] },
    { q: 'How many keys does a standard piano have?', a: ['88', '76', '96', '100'] },
    { q: 'How many minutes are in one day?', a: ['1440', '1240', '1400', '960'] },
    { q: 'Which animal is called the "ship of the desert"?', a: ['Camel', 'Horse', 'Elephant', 'Llama'] },
    { q: 'What is the largest organ of the human body?', a: ['Skin', 'Liver', 'Brain', 'Lungs'] },
    { q: 'What is the main language spoken in Brazil?', a: ['Portuguese', 'Spanish', 'English', 'French'] },
    { q: 'Which metal is made from bauxite ore?', a: ['Aluminum', 'Copper', 'Iron', 'Zinc'] },
    { q: 'Stalactites hang down from where?', a: ['Cave ceilings', 'Cave floors', 'Tree branches', 'Glaciers'] },
    { q: 'Coal is mostly made from what?', a: ['Ancient plants', 'Volcanic ash', 'Seashells', 'Sand'] },
    { q: 'What does a seismograph measure?', a: ['Earthquakes', 'Wind speed', 'Rainfall', 'Temperature'] },
    { q: 'About how many hours does Earth take to spin around once?', a: ['24', '12', '365', '48'] },
    { q: 'What is the largest bone in the human body?', a: ['Femur (thigh bone)', 'Skull', 'Spine', 'Rib'] },
    { q: 'Which planet is closest to the Sun?', a: ['Mercury', 'Venus', 'Earth', 'Mars'] },
    { q: 'What colour do you get by mixing blue and yellow?', a: ['Green', 'Purple', 'Orange', 'Brown'] },
    { q: 'How many days are in a leap year?', a: ['366', '365', '364', '360'] },
    { q: 'Who wrote "Romeo and Juliet"?', a: ['William Shakespeare', 'Charles Dickens', 'Mark Twain', 'Jane Austen'] },
    { q: 'What is magma called once it comes out onto the surface?', a: ['Lava', 'Ash', 'Basalt', 'Steam'] },
    { q: 'Which metal is the best known for not rusting and staying shiny for thousands of years?', a: ['Gold', 'Iron', 'Copper', 'Tin'] },
    { q: 'What is the name for a rock from space that lands on Earth?', a: ['Meteorite', 'Comet', 'Asteroid belt', 'Nebula'] },
    { q: 'What is the biggest hot desert in the world?', a: ['Sahara', 'Gobi', 'Kalahari', 'Mojave'] },
    { q: 'Which animal lays the largest eggs?', a: ['Ostrich', 'Chicken', 'Eagle', 'Penguin'] },
    { q: 'What is the frozen form of water called?', a: ['Ice', 'Steam', 'Dew', 'Fog'] }
  ],

  // Makes a random math question. `level` goes up as the match goes on.
  makeMath: function (level) {
    var r = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
    var type = ['add', 'sub', 'mul', 'div'][r(0, level < 2 ? 1 : 3)];
    var max = 10 + level * 8, q, ans;
    if (type === 'add') { var a = r(2, max), b = r(2, max); q = a + ' + ' + b; ans = a + b; }
    else if (type === 'sub') { var c = r(5, max + 5), d = r(1, c - 1); q = c + ' − ' + d; ans = c - d; }
    else if (type === 'mul') { var e = r(2, Math.min(12, 4 + level * 2)), f = r(2, 12); q = e + ' × ' + f; ans = e * f; }
    else { var g = r(2, Math.min(12, 3 + level * 2)), h = r(2, 12); q = (g * h) + ' ÷ ' + g; ans = h; }
    var wrong = [], tries = 0;
    while (wrong.length < 3 && tries++ < 50) {
      var w = ans + (Math.random() < 0.5 ? -1 : 1) * r(1, Math.max(3, Math.round(ans * 0.25)));
      if (w > 0 && w !== ans && wrong.indexOf(w) < 0) wrong.push(w);
    }
    while (wrong.length < 3) wrong.push(ans + wrong.length + 1);
    return { q: 'What is ' + q + '?', a: [String(ans)].concat(wrong.map(String)) };
  }
};
