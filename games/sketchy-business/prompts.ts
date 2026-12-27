/** What to draw, and three wrong titles that could fit the same drawing. Simple words, 40 characters at most. */
export interface Phrase { real:string; decoys:string[] }

export const phrases:Phrase[]=`
a nervous penguin at the dentist|a bird that ate too much candy|a penguin gets a haircut|the world's smallest doctor
a snail in a big hurry|a snail with a jet pack|the slowest race ever|a shell on wheels
a sleepy dragon in pajamas|a dragon who hates mornings|a lizard sleepover|a dragon with a cold
grandma riding a shark|a very wet birthday party|a surfer with no board|a shark taxi
a potato on vacation|a rock getting a suntan|a potato at the pool|the lazy egg
a cow stuck in an elevator|a cow at the office|a very heavy phone booth|a cow in a tiny house
a ghost afraid of the dark|a ghost with a night light|a bedsheet that can walk|a shy ghost
a robot learning to dance|a robot with loose screws|a toaster at a party|a robot that needs the toilet
a banana at the gym|a very strong banana|a banana in a fight|fruit lifting a car
a cat driving a bus|a bus full of mice|a cat late for work|the school bus of doom
a worm wearing a top hat|a rich noodle|a worm goes to a wedding|a magic sausage
a pizza that fights back|dinner takes revenge|an angry pizza|a pizza learns karate
a frog on a first date|a frog with stage fright|two frogs share a soda|a frog in love
a giant baby in the city|a baby eats a building|a very big diaper problem|a baby taller than trees
a pirate afraid of water|a pirate in the bath|a pirate who lost his boat|a pirate learns to swim
a chicken on the moon|a chicken looks for cheese|the first egg in space|a bird that flew too high
a bear doing yoga|a bear stuck in a tree|a bear falls over|a bear with a sore back
a wizard doing the dishes|a wizard cooks soup|a very clean spell|magic bubble bath
a snowman at the beach|a melting mistake|a snowman gets a tan|a snowman sells ice cream
a spider wearing eight boots|a spider shoe store|a spider in the rain|a bug with sore feet
a monkey cutting hair|a monkey steals a wig|the worst barber ever|a monkey with scissors
an elephant on a tiny bike|an elephant breaks a chair|the circus is late|a bike with a flat tire
a vampire eating salad|a vampire with a toothache|a vampire on a diet|dinner without blood
a duck who is a detective|a duck lost its glasses|a duck finds a clue|the case of the missing bread
a cactus that wants a hug|a cactus with no friends|a green porcupine|a lonely plant
a fish with an umbrella|a fish who hates rain|a dry fish|a fish in a storm
a dinosaur brushing its teeth|a dinosaur eats a tree|a dinosaur with bad breath|the last toothbrush
a king stuck on the toilet|a king with no paper|the smelly throne|a king loses his pants
a dog walking its human|a dog buys a leash|a very lazy walk|a man chases a cat
a superhero with a cold|a sneezing superhero|a cape that is too long|a hero needs a tissue
an octopus playing drums|an octopus makes pancakes|the loudest squid|eight arms, no rhythm
a unicorn in a traffic jam|a horse late for school|a unicorn honks its horn|a very slow parade
a hot dog running from a dog|lunch runs away|a sausage in a race|a dog chases its dinner
an alien buying socks|an alien with cold feet|an alien at the mall|three feet, two shoes
a mouse with a huge cheese|a mouse moves house|a mouse finds the moon|a cheese that rolls away
a tree that is ticklish|a laughing tree|a tree with bugs|a squirrel tells a joke
a zombie at a spelling bee|a zombie goes to school|a zombie forgets a word|brains on the test
a giraffe in a small car|a giraffe with a sore neck|a car with a hole on top|a giraffe learns to drive
a bee that lost its keys|a bee locked out of its hive|a bee cleans the house|a fly with a big problem
a knight fighting a toaster|a knight makes breakfast|a hot sword fight|burnt toast of doom
an owl who drinks too much coffee|an owl who can't sleep|an owl on a night shift|a bird with big eyes
a pig on a trampoline|a pig learns to fly|a very bouncy farm|bacon in the air
a turtle with a rocket|a turtle wins the race|a turtle blows up|the fastest shell on earth
a mermaid in the shower|a fish with long hair|a mermaid out of water|a wet surprise
a camel eating spaghetti|a camel with a wig|a camel sneezes noodles|lunch in the desert
a skeleton at the doctor|a skeleton breaks a leg|a very thin patient|a doctor finds a bone
a kangaroo with a full pocket|a kangaroo steals snacks|a kangaroo goes shopping|a jumping backpack
a goat eating homework|a goat goes to school|a goat reads a book|the teacher will never believe it
a sheep counting people|a sheep who can't sleep|a very boring dream|a man jumps a fence
a crab opening a present|a crab cuts the cake|a crab breaks a gift|a birthday with pinching
a bird stuck in a sweater|a bird that hates winter|a knitted chicken|a gift from grandma
a lion with a bad hair day|a lion at the hair salon|a cat in the wind|a lion hides under a hat
a cloud that is grumpy|a cloud with a headache|the angry sky|rain on a picnic
a sandwich in love|a kiss with mustard|two slices of bread|lunch gets married
a moose on a slide|a moose at the playground|a deer with big plans|a very fast moose
a shoe with teeth|a hungry sneaker|a boot bites a toe|the shoe that ate socks
a whale in a bathtub|a very full bath|a whale hides from a boat|the tub is too small
a carrot chasing a rabbit|a vegetable gets angry|a rabbit runs from lunch|the carrot strikes back
a ninja in a noisy suit|a ninja drops a pan|the loudest secret mission|a ninja with bells on
an egg crossing the road|an egg in big trouble|breakfast on the run|an egg looks both ways
a hedgehog with balloons|a hedgehog ruins a party|a very sharp birthday|pop goes the party
a teacher made of jelly|a wobbly lesson|the class eats the teacher|a school dinner comes alive
a hippo in ballet shoes|a hippo falls off a stage|a very heavy dance|a hippo on tiptoes
a plumber finds a crocodile|a crocodile in the sink|a very bad toilet day|a pipe with teeth
`.trim().split('\n').map(line=>{
  const [real,...decoys]=line.split('|')
  return {real,decoys}
})
