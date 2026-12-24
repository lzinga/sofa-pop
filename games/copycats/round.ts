import * as draw from './draw'
import * as pantry from './pantry'
import type { RoundDefinition } from '../../core/round'
import { playerName } from '../../core/net/room'

const pairs = [
  ['What sound brings a cat running to the kitchen?', 'What sound wakes a cat from a nap?'],
  ['Where would you hide a tin of tuna?', 'Where would you hide an empty tuna tin?'],
  ['What would you knock off the counter for attention?', 'What would you knock off the counter by accident?'],
  ['What would you steal from a picnic basket?', 'What would you steal from a lunchbox?'],
  ['What would you wear to sneak past the dog?', 'What would you wear to impress the dog?'],
  ['What do you do when the fridge opens?', 'What do you do when the front door opens?'],
  ['What would a cat bring to a dinner party?', 'What would a cat bring home from a dinner party?'],
  ['Where would a cat wait for dinner?', 'Where would a cat nap after dinner?']
]
const challenges = [
  {variant:'text', title:'One cat already ate. Who’s back for seconds?', questions:pairs},
  {variant:'drawing', title:'Sketch the evidence. No words allowed!', questions:[
    ['Draw a fish you’d serve for dinner.', 'Draw a fish you’d keep as a pet.'],
    ['Draw a hiding place for a stolen snack.', 'Draw a hiding place for a sleepy cat.'],
    ['Draw a cat asking for food.', 'Draw a cat asking for a cuddle.'],
    ['Draw a disguise to fool the chef.', 'Draw a disguise to fool the dog.']
  ]},
  {variant:'snack', title:'Raid the pantry! Pick two snacks.', questions:[
    ['Which two treats would you save for midnight?', 'Which two treats would you sneak before dinner?'],
    ['Pack two treats for a picnic.', 'Pack two treats for a long car ride.'],
    ['Pick two snacks to distract the dog.', 'Pick two snacks to distract the chef.'],
    ['Pick two toppings for a birthday pizza.', 'Pick two toppings for a breakfast pizza.']
  ]},
  {variant:'meter', title:'Set the Meow Meter from 0 to 10.', questions:[
    ['How loudly would you beg for tuna?', 'How loudly would you beg to go outside?'],
    ['How sneaky is a cat near an open fridge?', 'How sneaky is a cat near a sleeping dog?'],
    ['How guilty would you feel stealing a sausage?', 'How guilty would you feel stealing a chair?'],
    ['How excited are you to hear a tin open?', 'How excited are you to hear a bag rustle?']
  ]}
]
export const round: RoundDefinition = {
  create(players,n) {
    const {variant,title,questions}=challenges[(n-1)%challenges.length]
    const cycle=Math.floor((n-1)/challenges.length)
    const pair=questions[cycle%questions.length]
    const odd=players[Math.floor(Math.random()*players.length)]
    return { title, variant, odd, oddLabel:'Copycat',
      prompt:seat=>pair[Number(seat===odd)],
      question:pair[0]+'  •  Who copied a dinner ticket?',
      reveal:'The copied ticket asked “'+pair[1]+'”',
      outcome:(name,caught)=>name+(caught?' was caught! One dinner per cat.':' fooled the room and got a second dinner!') }
  },
  compose(root,prompt,submit,variant) {
    const question=document.createElement('h2')
    question.textContent=prompt
    const ticket=document.createElement('strong')
    ticket.textContent='Dinner ticket • Keep it secret'
    root.append(ticket,question)
    if(variant==='drawing') return draw.compose(root,submit)
    if(variant==='snack' || variant==='meter') return pantry.compose(root,submit,variant)
    const form=document.createElement('form')
    const field=document.createElement('input')
    field.placeholder='Your answer'
    field.setAttribute('aria-label','Your answer')
    field.required=true
    field.maxLength=96
    field.autocomplete='off'
    const send=document.createElement('button')
    send.textContent='Send answer'
    form.append(field,send)
    form.onsubmit=e=>{
      e.preventDefault()
      const answer=playerName(field.value)
      if (answer) submit(answer)
      else { field.setCustomValidity('Use 1–24 characters without addresses.'); field.reportValidity() }
    }
    field.oninput=()=>field.setCustomValidity('')
    root.append(form)
  },
  valid(entry,_prompt,variant) {
    if(variant==='drawing') return draw.valid(entry)
    if(variant==='snack' || variant==='meter') return pantry.valid(entry,variant)
    return !!entry && playerName(entry)===entry
  },
  card(root,entry,_volume,variant) {
    if(variant==='drawing') return draw.card(root,entry)
    if(variant==='snack' || variant==='meter') return pantry.card(root,entry,variant)
    root.textContent='“'+entry+'”'
  }
}
