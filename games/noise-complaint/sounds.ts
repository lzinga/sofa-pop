/**
 * The whole noise library. To swap a clip, replace audio/ui/<id>.mp3. To add one, add a row and its mp3.
 * Any total from eight up works, and ids must be unique. Names hint at how the clip really sounds, in 24
 * characters or fewer with no word over eight letters, so they fit a phone pad.
 */
export type Sound = { id:string; emoji:string; name:string; kind:'animal'|'people'|'thing'; weird?:boolean }
/** weird marks the odd ones. Every hand holds three of them. */
const row = (kind:Sound['kind'],weird=false) => ([id,emoji,name]:string[]):Sound => ({id,emoji,name,kind,weird})
export const sounds:Sound[] = [
  ...[
    ['dog','🐶','Sled dog double woof'],
    ['cat','🐱','Long needy meow'],
    ['hen','🐔','Very annoyed hen'],
    ['rooster','🐓','Wake-up rooster crow'],
    ['cow','🐮','Long low moo'],
    ['donkey','🫏','Rude donkey bray'],
    ['pig','🐷','Grumpy pig grunts'],
    ['sheep','🐑','Wobbly sheep baa'],
    ['goat','🐐','Grumpy old goat'],
    ['kid','🍼','Baby goat wants Mum'],
    ['duck','🦆','Bossy duck quacks'],
    ['horse','🐴','Dramatic horse neigh'],
    ['crow','🐦','Rude crow caw'],
    ['frog','🐸','Croaky pond frog'],
    ['hiss','🦉','Hissing barn owl'],
    ['owl','🌙','Spooky owl hoot'],
    ['cockatiel','🦜','Shy parakeet chirps'],
    ['purr','😻','Loud rumbly cat purr'],
    ['growl','😾','Cranky cat growl'],
    ['kitten','🐈','Tiny kitten mew'],
    ['yappy','🐕','Small yappy dog'],
    ['chick','🐥','Cheepy baby chick'],
    ['bee','🐝','Big bumbling bee'],
    ['gull','🍟','Hungry seagull squawk'],
    ['piha','🌴','Screechy jungle bird'],
    ['dogs','🐾','Rowdy dog pack'],
    ['deer','🦌','Squealy deer call'],
  ].map(row('animal')),
  ...[
    ['elk','🏔️','Whistly elk bugle'],
    ['snipe','🌾','Wobbly bird-tail hoot'],
    ['pigfrog','🐽','Oink-oink pig frog'],
    ['ptarmigan','❄️','Rattly snow bird cackle'],
    ['whale','🐳','Whale goes whup'],
    ['anhinga','🌿','Swamp bird motor croak'],
    ['pony','🎠','Three tiny pony toots'],
    ['singdog','🎤','Dog holds a long note'],
    ['horselips','🐎','Flappy horse snort'],
    ['hippo','🦛','Grumbly hippo grunts'],
    ['turkey','🦃','Bubbly turkey gobble'],
    ['peacock','👑','Drama queen peacock'],
    ['gibbon','🐒','Swoopy gibbon whoop'],
    ['guineapig','🐹','Wheeky guinea pigs'],
    ['sealion','🌊','Burpy sea lion honk'],
    ['camel','🐫','Moany camel foghorn'],
    ['pug','🦴','Snorty pug snuffle'],
    ['hedgehog','🦔','Squeaky lost hedgehog'],
    ['toad','📟','Toad that beeps'],
    ['kookaburra','😂','Bird that laughs at you'],
    ['elephant','🐘','Elephant trumpet toot'],
  ].map(row('animal',true)),
  ...[
    ['burp','🥤','Deep rumbly burp'],
    ['fart','💨','Long flappy fart'],
    ['snore','😴','Big rumbly snore'],
    ['cackle','🧙','Shrieky witch cackle'],
    ['trombone','😢','Sad wah-wah horn'],
    ['party','🥳','Party blower toot'],
    ['sneeze','🤧','Wind-up sneeze'],
    ['achoo','😤','Quick loud achoo'],
    ['wail','😭','Furious baby wail'],
    ['giggle','👶','Tickled baby giggle'],
    ['hysterics','🤪','Unhinged laughing fit'],
    ['ogre','👹','Deep ogre laugh'],
    ['kiss','💋','Three smacky kisses'],
    ['applause','👏','Burst of applause'],
    ['yawn','🥱','Long sleepy yawn'],
    ['gargle','🪥','Gurgly gargle'],
    ['noseblow','👃','Honking nose blow'],
    ['zombie','🧟','Hungry zombie growl'],
    ['ghost','👻','Hooting ghost wail'],
    ['teeth','🥶','Cold teeth chatter'],
    ['tongue','👅','Clicky tongue clucks'],
    ['oi','😗','Sharp hey-you whistle'],
    ['scream','😱','One very long scream'],
    ['slap','🖐️','Three quick slaps'],
    ['fakecat','🙀','Person faking a meow'],
    ['apple','🍎','Crunchy apple bite'],
    ['toot','🫢','Tiny sneaky toot'],
    ['slurp','🧋','Last-drop straw slurp'],
    ['lick','🍦','Slobbery wet lick'],
  ].map(row('people')),
  ...[
    ['ahem','🧐','Fussy throat clear'],
    ['ptooey','💦','Big ptooey spit'],
    ['chomp','🍔','Noisy chomp and chew'],
    ['deflate','🍑','Fart running out of puff'],
    ['boo','👎','Grumpy crowd boo'],
    ['yeah','🙌','Kids yelling yeah'],
    ['cowboys','🤠','Whooping cowboys'],
    ['strain','🏋️','Heave-ho strain grunt'],
    ['tummy','🍕','Gurgly tummy rumble'],
    ['sniffle','🤒','Stuffy double sniff'],
    ['fakehen','🥚','Person faking a hen'],
    ['hoho','🎄','Jolly ho ho ho'],
    ['gulp','😳','Two nervous gulps'],
    ['lippop','👄','Poppy lip smacks'],
    ['gremlin','😜','Goofy gremlin giggle'],
    ['gibberish','🙃','Mumbly nonsense talk'],
    ['fakewolf','🐺','Man howling like a wolf'],
    ['throatsong','🧘','Buzzy throat singing'],
    ['swoopy','🎢','Silly mee-hee-hoo'],
    ['squeal','🐭','Squeaky throat shriek'],
    ['villain','😈','Mwah-ha-ha villain'],
    ['pompom','🎵','Pim-pa-pa-poom tune'],
  ].map(row('people',true)),
  ...[
    ['doorbell','🔔','Ding-dong doorbell'],
    ['boing','🤸','Cartoon spring boing'],
    ['siren','🚨','Nee-naw siren'],
    ['bubbles','🫧','Glub-glub bubbles'],
    ['whistle','🛝','Swoopy slide whistle'],
    ['honk','🚲','Double bike horn honk'],
    ['ahooga','🚗','Old car ahooga horn'],
    ['rimshot','🥁','Ba-dum-tss joke drums'],
    ['smash','🍽️','Glass-shatter smash'],
    ['flush','🚽','Swooshy toilet flush'],
    ['creak','🚪','Slow haunted door creak'],
    ['phone','☎️','Bossy old phone ring'],
    ['alarm','⏰','Frantic alarm clock'],
    ['truck','🚚','Big truck horn blast'],
    ['typing','⌨️','Clacky old typing'],
    ['jackhammer','🚧','Rattly road drill'],
    ['chainsaw','🪚','Growly chainsaw'],
    ['can','🥫','Fizzy can crack-open'],
    ['zip','🤐','Speedy zipper zip'],
    ['toyhorn','🚜','Toy tractor beeps'],
    ['toydog','🧸','Squeaky plush toy'],
    ['counterbell','🛎️','Hotel counter ding'],
    ['gong','🥇','Big dramatic gong'],
    ['balloon','🎈','Three balloon pops'],
    ['thunder','⛈️','Rumbly thunder clap'],
    ['steamwhistle','🚂','Choo-choo train whistle'],
    ['kettle','🫖','Shrieky tea kettle'],
    ['knock','✊','Rat-a-tat door knock'],
    ['slinky','🌀','Jangly metal slinky'],
    ['sleigh','🎅','Jingly sleigh bells'],
    ['moobox','📦','Tip-over toy moo box'],
  ].map(row('thing')),
  ...[
    ['modem','💻','Dial-up modem screech'],
    ['tape','🎁','Scratchy sticky tape'],
    ['velcro','👟','Big velcro rip'],
    ['didge','🪵','Wobbly didge drone'],
    ['plughole','🛁','Burpy sink drain'],
    ['foam','🧔','Shaving foam squirt'],
    ['violin','🎻','Beginner violin screech'],
    ['buzzer','❌','Zappy game buzzer'],
    ['bikebrake','🚴','Squealy bike brakes'],
    ['coinspin','💰','Coin spinning to a stop'],
    ['bigspring','🔩','Big wobbly spring'],
    ['saturn','🌌','Saturn’s spooky radio'],
    ['popcorn','🍿','Popcorn going bonkers'],
    ['mud','👢','Squelchy mud step'],
    ['adder','📠','Clattery adding machine'],
    ['shoes','🏀','Squeaky gym shoes'],
    ['rover','🚀','Clanky Mars rover'],
    ['suckers','🐙','Three suction cup pops'],
  ].map(row('thing',true)),
]

/** The prompts. They are the star of the TV, so keep them under 50 characters. */
export const scenes = [
  'Dad tries to sneak a midnight snack',
  'The dog takes over the school bus',
  'Grandma lands on the moon',
  'The birthday cake makes a getaway',
  'A dinosaur joins the family band',
  'Someone is hiding in the laundry basket',
  'The new neighbour is definitely a robot',
  'A penguin gets stuck in the elevator',
  'Nobody can find the TV remote',
  'The turkey was not ready to be dinner',
  'A ghost tries to make breakfast',
  'Uncle fixes the kitchen sink',
  'The world’s worst school concert',
  'Bath time goes very wrong',
  'A pirate moves in upstairs',
  'The babysitter falls asleep first',
  'Santa takes the wrong chimney',
  'The hamster drives to the shops',
  'Yoga class with the whole zoo',
  'A quiet day at the library',
  'Grandpa’s chair has a secret button',
  'The snowman comes inside to warm up',
  'A dragon catches a cold',
  'The family camping trip, night one',
  'An alien orders a pizza',
  'The baby is now the boss',
  'The last thing you want to hear from your soup',
  'The last thing you want to hear from the fridge',
  'The last thing you want to hear from a barber',
  'The last thing you want to hear from a magician',
  'The last thing you want to hear at a wedding',
  'What broccoli really sounds like',
  'What the inside of a teapot really sounds like',
  'What a unicorn really sounds like',
  'What fish really say to each other',
  'What Dad’s dancing really sounds like',
  'What a mermaid’s singing really sounds like',
  'The sound of a sandwich falling in love',
  'The sound of one sock looking for the other',
  'The sound of a very bad idea',
  'The sound of Grandma winning at video games',
  'The sound of a cactus getting a hug',
  'The sound of a superhero with no useful powers',
  'The sound of too much cheese',
  'The sound of an octopus getting dressed',
  'The sound of a giant tiptoeing',
  'The sound of ten clowns in one tiny car',
  'The sound of a potato becoming famous',
  'The sound of a grown-up trying to be cool',
  'The sound of a cloud with a tummy ache',
  'The magician’s rabbit goes on strike',
  'The school photo goes horribly wrong',
  'The giraffe tries the bouncy castle',
  'The wizard sneezes in the middle of a spell',
  'Somebody fed the plant the wrong stuff',
  'The king sits on his own crown',
  'The time machine breaks down in the wrong year',
  'The spaceship has run out of toilet paper',
  'The dentist gets the giggles',
  'The rollercoaster stops for a tea break',
  'A moose walks into a fancy restaurant',
  'The pancake never came back down',
  'The parrot repeats Dad’s phone call',
  'A spider’s very first tap dance lesson',
  'What the goldfish does when nobody is watching',
  'What garden gnomes do when nobody is watching',
  'What teachers do when nobody is watching',
  'What statues do when the museum closes',
  'What the vacuum cleaner does on its day off',
  'What your teddy does while you are at school',
  'What a vampire does at the beach',
  'What the tooth fairy does on her day off',
  'What a knight does when his armour itches',
  'What Bigfoot does in the shower',
  'The sound of the worst Christmas present ever',
  'The Christmas tree tries to escape',
  'A snowball fight between two grandmas',
  'What Santa’s reindeer do in July',
  'What the elves do when Santa is asleep',
]

export const paletteSize = 8

export function shuffle<T>(items:readonly T[]):T[] {
  const out = [...items]
  for (let i=out.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[out[i],out[j]] = [out[j],out[i]]
  }
  return out
}

/** Deal everything once before anything comes back. After a reshuffle the last few items (rest) go to the bottom. */
export function deck<T>(items:readonly T[],rest = 1) {
  let left:T[] = [], recent:T[] = []
  return () => {
    if (!left.length) left = [...shuffle(recent),...shuffle(items.filter(item => !recent.includes(item)))]
    const next = left.pop()!
    recent = [...recent,next].slice(-rest)
    return next
  }
}

const kinds = ['animal','people','thing'] as const
// A round takes at most two from one deck, so resting eight keeps a four-round match free of repeats.
const decks = kinds.map(kind => [false,true].map(weird => deck(sounds.filter(s => s.kind === kind && !!s.weird === weird),8)))
const skip = deck(kinds.map((_,i) => i))
/** Eight sounds for a round: one weird and one classic of each kind, plus two more classics of different kinds. */
export function dealPalette():Sound[] {
  const without = skip()
  return shuffle(decks.flatMap(([classic,weird],i) => i === without ? [weird(),classic()] : [weird(),classic(),classic()]))
}

/** The round's variant carries its palette, so the TV and every phone read an entry the same way. */
export const packPalette = (palette:Sound[]) => palette.map(s => s.id).join('.')
export function readPalette(variant=''):Sound[] {
  const found = variant.split('.').map(id => sounds.find(s => s.id === id))
  return found.length === paletteSize && found.every(s => s !== undefined) ? found : sounds.slice(0,paletteSize)
}

/** Private to one phone: the scene, then the pad number of the sound that player has to use. */
export const packPrompt = (scene:string,slot:number) => scene+'\n'+slot
export function readPrompt(prompt:string) {
  const [,scene,slot] = /^(.+)\n([0-7])$/.exec(prompt) ?? []
  return scene ? {scene,slot:Number(slot)} : undefined
}

/** Four pad numbers, one per beat, with the secret sound somewhere among them. */
export function validStory(entry:unknown,prompt:string) {
  const secret = readPrompt(prompt)
  return typeof entry === 'string' && /^[0-7]{4}$/.test(entry) && !!secret && entry.includes(String(secret.slot))
}
