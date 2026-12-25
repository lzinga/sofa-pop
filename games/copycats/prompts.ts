/** Two questions that can honestly share an answer. Either one can be the odd question. */
export type Pair = readonly [string, string]
export type Variant = 'text'|'drawing'|'snack'|'meter'

/**
 * Deal every card once in a random order, then shuffle again.
 * A new shuffle never opens with the card that was dealt last.
 */
export function deck<T>(cards:readonly T[], random:()=>number=Math.random):()=>T {
  let pile:T[]=[], last:T|undefined
  return ()=>{
    if(!pile.length){
      pile=[...cards]
      for(let i=pile.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1))
        ;[pile[i],pile[j]]=[pile[j],pile[i]]
      }
      // Cards leave from the end of the pile.
      if(pile.length>1 && pile[pile.length-1]===last) pile.unshift(pile.pop()!)
    }
    return last=pile.pop()!
  }
}

// Short answers fit in 24 characters. Test a new pair by finding three answers that suit both sides.
export const challenges: {variant:Variant; title:string; questions:Pair[]}[] = [
  {variant:'text', title:'One cat already ate. Who’s back for seconds?', questions:[
    ['What sound brings a cat running to the kitchen?', 'What sound wakes a cat from a nap?'],
    ['Where would you hide a tin of tuna?', 'Where would you hide from bath time?'],
    ['What would you knock off the counter for attention?', 'What would you knock off the counter by accident?'],
    ['What would you steal from a picnic basket?', 'What would you steal from a lunchbox?'],
    ['What would you wear to sneak past the dog?', 'What would you wear to impress the dog?'],
    ['What do you do when the fridge opens?', 'What do you do when the front door opens?'],
    ['What would a cat bring to a dinner party?', 'What would a cat sneak home from a dinner party?'],
    ['Where would a cat wait for dinner?', 'Where would a cat nap after dinner?'],
    ['What is the worst thing to find in your soup?', 'What is the worst thing to find in your shoe?'],
    ['What would a cat buy with a hundred dollars?', 'What would a cat ask for on its birthday?'],
    ['What does a cat do at 3 in the morning?', 'What does a cat do when nobody is home?'],
    ['What is a good excuse for being late to dinner?', 'What is a good excuse for skipping the dishes?'],
    ['Name something that smells amazing.', 'Name something you could smell from outside.'],
    ['What makes you leave the table in a hurry?', 'What makes you jump off the couch?'],
    ['What would you put on toast?', 'What would you put on a baked potato?'],
    ['What should never go in a sandwich?', 'What should never go in a blender?'],
    ['What would a cat keep in its pockets?', 'What would a cat keep under its bed?'],
    ['Name something sticky in the kitchen.', 'Name something messy in the kitchen.'],
    ['What food is hardest to eat politely?', 'What food is the most fun to eat?'],
    ['What do you pack for a sleepover?', 'What do you pack for a camping trip?'],
    ['What would you name a fancy restaurant for cats?', 'What would you name a pirate ship full of cats?'],
    ['Name something you’d eat with a spoon.', 'Name something you’d eat straight from the tub.'],
    ['What would a cat complain about at a hotel?', 'What would a cat complain about on a plane?'],
    ['What would you do with a giant meatball?', 'What would you do with a giant ball of yarn?']
  ]},
  {variant:'drawing', title:'Sketch the evidence. No words allowed!', questions:[
    ['Draw a fish you’d serve for dinner.', 'Draw a fish you’d keep as a pet.'],
    ['Draw a hiding place for a stolen snack.', 'Draw a hiding place for a sleepy cat.'],
    ['Draw a cat asking for food.', 'Draw a cat asking for a cuddle.'],
    ['Draw a disguise to fool the chef.', 'Draw a disguise to fool the dog.'],
    ['Draw a birthday cake.', 'Draw a wedding cake.'],
    ['Draw something hot from the kitchen.', 'Draw something you’d eat at a campfire.'],
    ['Draw a monster that lives in the fridge.', 'Draw a monster that lives under the bed.'],
    ['Draw a hat for a chef.', 'Draw a hat for a very important cat.'],
    ['Draw a cat right after dinner.', 'Draw a cat right after a bath.'],
    ['Draw something round you can eat.', 'Draw something round you can roll.'],
    ['Draw a getaway car for a snack thief.', 'Draw a car for a food delivery cat.'],
    ['Draw what a cat dreams about.', 'Draw what a cat sees out the window.']
  ]},
  {variant:'snack', title:'Raid the pantry! Pick two snacks.', questions:[
    ['Which two treats would you save for midnight?', 'Which two treats would you sneak before dinner?'],
    ['Pack two treats for a picnic.', 'Pack two treats for a long car ride.'],
    ['Pick two snacks to distract the dog.', 'Pick two snacks to distract the chef.'],
    ['Pick two toppings for a birthday pizza.', 'Pick two toppings for a breakfast pizza.'],
    ['Which two would make the best sandwich?', 'Which two would make the best burger?'],
    ['Which two would you serve to a queen?', 'Which two would you serve to your grandma?'],
    ['Which two smell the strongest?', 'Which two would you never keep in your pocket?'],
    ['Which two would you eat every day for a year?', 'Which two would you take to a desert island?'],
    ['Which two would be hardest to share?', 'Which two would you trade your homework for?'],
    ['Which two would win a food fight?', 'Which two would be messiest to juggle?'],
    ['Pick two snacks for movie night.', 'Pick two snacks for a sleepover.'],
    ['Which two would you eat cold?', 'Which two would you eat in bed?']
  ]},
  {variant:'meter', title:'Set the Meow Meter from 0 to 10.', questions:[
    ['How loudly would you beg for tuna?', 'How loudly would you beg to go outside?'],
    ['How sneaky is a cat near an open fridge?', 'How sneaky is a cat near a sleeping dog?'],
    ['How guilty would you feel eating the last cookie?', 'How guilty would you feel blaming the dog?'],
    ['How excited are you to hear a tin open?', 'How excited are you to hear a bag rustle?'],
    ['How brave are you around a vacuum cleaner?', 'How brave are you around a big spider?'],
    ['How good are you at keeping a secret?', 'How good are you at hiding a present?'],
    ['How grumpy are you before breakfast?', 'How grumpy are you when a nap gets interrupted?'],
    ['How messy is your bedroom right now?', 'How messy are you when you eat spaghetti?'],
    ['How likely are you to lick the plate?', 'How likely are you to eat food off the floor?'],
    ['How well could you dance on a table?', 'How well could you sing in front of a crowd?'],
    ['How hard is it to skip snacks for a whole day?', 'How hard is it to stay quiet for a whole day?'],
    ['How good would you be at catching a mouse?', 'How good would you be at climbing a tree?']
  ]}
]
