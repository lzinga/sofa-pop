import { useState } from 'preact/hooks'
import { defineStep, type Question } from '../../core/steps/step'
import { Ask, card, screen } from '../../core/view'

const snacks=['🐟 Tuna','🍗 Chicken','🧀 Cheese','🥓 Bacon','🍤 Prawn','🍕 Pizza','🥚 Egg','🥞 Pancakes']
const random=(n:number)=>Math.floor(Math.random()*n)

/** Pick two snacks. The answer holds their positions in order, such as '07'. */
export const snackStep=(seconds:number)=>defineStep<Question,string>({
  seconds,
  valid:(answer):answer is string=>typeof answer==='string' && /^[0-7]{2}$/.test(answer) && answer[0]<answer[1],
  timeout(){
    const first=random(snacks.length)
    return [first,(first+1+random(snacks.length-1))%snacks.length].sort().join('')
  },
  phone:screen(({prompt,submit,draft})=>{
    const [chosen,setChosen]=useState<number[]>([])
    const full=chosen.length===2
    function toggle(i:number){
      const next=chosen.includes(i)?chosen.filter(n=>n!==i):[...chosen,i].sort()
      if(next.length>2) return
      setChosen(next)
      if(next.length===2) draft(next.join(''))
    }
    return <>
      <Ask {...prompt}/>
      <div class="pantry">
        {snacks.map((name,i)=>
          <button type="button" data-snack={i} aria-pressed={chosen.includes(i)}
            disabled={full && !chosen.includes(i)} onClick={()=>toggle(i)}>{name}</button>)}
      </div>
      <button type="button" data-submit="" disabled={!full} onClick={()=>submit(chosen.join(''))}>
        {full?'Send snacks':'Pick '+(2-chosen.length)+' more'}
      </button>
    </>
  }),
  card:card(answer=>[...answer].map(choice=><div>{snacks[Number(choice)]}</div>))
})

/** The Meow Meter, a slider from '0' to '10'. */
export const meterStep=(seconds:number)=>defineStep<Question,string>({
  seconds,
  valid:(answer):answer is string=>typeof answer==='string' && /^(?:[0-9]|10)$/.test(answer),
  timeout:()=>String(random(11)),
  phone:screen(({prompt,submit,draft})=>{
    const [value,setValue]=useState('5')
    // The draft goes out once per move, not for every number on the way.
    return <>
      <Ask {...prompt}/>
      <output>{value} / 10</output>
      <input type="range" min="0" max="10" value={value} aria-label="Meow Meter"
        onInput={e=>setValue(e.currentTarget.value)} onChange={e=>draft(e.currentTarget.value)}/>
      <button type="button" data-submit="" onClick={()=>submit(value)}>Lock it in</button>
    </>
  }),
  card(root,answer){
    root.className='meow'
    root.setAttribute('aria-label','Meow Meter: '+answer+' out of 10')
    root.setAttribute('role','img')
    drawMeter(root,answer)
  }
})
const drawMeter=card((answer:string)=><><span>{answer}</span><i style={{'--fill':Number(answer)*10+'%'}}/></>)
