import { defineStep, showQuestion, type Question } from '../../core/steps/step'

const snacks=['🐟 Tuna','🍗 Chicken','🧀 Cheese','🥓 Bacon','🍤 Prawn','🍕 Pizza','🥚 Egg','🥞 Pancakes']
const random=(n:number)=>Math.floor(Math.random()*n)
function button(label:string){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=label
  return b
}

/** Pick two snacks. The answer holds their positions in order, such as '07'. */
export const snackStep=(seconds:number)=>defineStep<Question,string>({
  seconds,
  valid:(answer):answer is string=>typeof answer==='string' && /^[0-7]{2}$/.test(answer) && answer[0]<answer[1],
  timeout(){
    const first=random(snacks.length)
    return [first,(first+1+random(snacks.length-1))%snacks.length].sort().join('')
  },
  phone(root,prompt,submit,draft){
    showQuestion(root,prompt)
    const send=button('')
    send.dataset.submit=''
    const chosen=new Set<number>(), answer=()=>[...chosen].sort().join('')
    const grid=document.createElement('div')
    grid.className='pantry'
    const choices=snacks.map((item,i)=>{
      const b=button(item)
      b.dataset.snack=String(i)
      b.onclick=()=>{
        if(chosen.has(i))chosen.delete(i)
        else if(chosen.size<2)chosen.add(i)
        update()
        if(chosen.size===2)draft(answer())
      }
      grid.append(b)
      return b
    })
    function update(){
      choices.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(chosen.has(i)))
        b.disabled=chosen.size===2 && !chosen.has(i)
      })
      send.disabled=chosen.size!==2
      send.textContent=send.disabled?'Pick '+(2-chosen.size)+' more':'Send snacks'
    }
    send.onclick=()=>submit(answer())
    update()
    root.append(grid,send)
  },
  card(root,answer){
    for(const choice of answer){
      const food=document.createElement('div')
      food.textContent=snacks[Number(choice)]
      root.append(food)
    }
  }
})

/** The Meow Meter, a slider from '0' to '10'. */
export const meterStep=(seconds:number)=>defineStep<Question,string>({
  seconds,
  valid:(answer):answer is string=>typeof answer==='string' && /^(?:[0-9]|10)$/.test(answer),
  timeout:()=>String(random(11)),
  phone(root,prompt,submit,draft){
    showQuestion(root,prompt)
    const send=button('Lock it in')
    send.dataset.submit=''
    const range=document.createElement('input')
    range.type='range'
    range.min='0'
    range.max='10'
    range.value='5'
    range.setAttribute('aria-label','Meow Meter')
    const score=document.createElement('output')
    const update=()=>{score.value=range.value+' / 10'}
    range.oninput=update
    // Once per move, not for every number on the way.
    range.onchange=()=>draft(range.value)
    update()
    send.onclick=()=>submit(range.value)
    root.append(score,range,send)
  },
  card(root,answer){
    const score=document.createElement('span')
    score.textContent=answer
    const bar=document.createElement('i')
    bar.style.setProperty('--fill',Number(answer)*10+'%')
    root.className='meow'
    root.setAttribute('aria-label','Meow Meter: '+answer+' out of 10')
    root.setAttribute('role','img')
    root.append(score,bar)
  }
})
