const snacks=['🐟 Tuna','🍗 Chicken','🧀 Cheese','🥓 Bacon','🍤 Prawn','🍕 Pizza','🥚 Egg','🥞 Pancakes']
type Mode='snack'|'meter'
export function valid(entry:string,variant:Mode) {
  return variant==='meter'?/^(?:[0-9]|10)$/.test(entry):/^[0-7]{2}$/.test(entry) && entry[0]<entry[1]
}
function button(label:string){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=label
  return b
}
export function compose(root:HTMLElement,submit:(entry:string)=>void,variant:Mode){
  const send=button(variant==='meter'?'Lock it in':'Send snacks')
  send.dataset.submit=''
  if(variant==='meter'){
    const range=document.createElement('input')
    range.type='range'
    range.min='0'
    range.max='10'
    range.value='5'
    range.setAttribute('aria-label','Meow Meter')
    range.style.accentColor='#b02458'
    const score=document.createElement('output')
    score.style.cssText='display:block;font:42px Lilita'
    const update=()=>{score.value=range.value+' / 10'}
    range.oninput=update
    update()
    const hint=document.createElement('p')
    hint.textContent='0 = Not at all   •   10 = Maximum!'
    send.onclick=()=>submit(range.value)
    root.append(score,range,hint,send)
    return
  }
  const chosen=new Set<number>()
  const grid=document.createElement('div')
  grid.className='pantry'
  const choices=snacks.map((item,i)=>{
    const b=button(item)
    b.dataset.snack=String(i)
    b.onclick=()=>{
      if(chosen.has(i))chosen.delete(i)
      else if(chosen.size<2)chosen.add(i)
      update()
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
  send.onclick=()=>submit([...chosen].sort().join(''))
  update()
  root.append(grid,send)
}
export function card(root:HTMLElement,entry:string,variant:Mode){
  if(variant==='meter'){
    const bar=document.createElement('meter')
    bar.max=10
    bar.value=Number(entry)
    bar.style.cssText='display:block;width:90%;margin:auto;height:3vh'
    bar.setAttribute('aria-label','Meow Meter')
    root.append(entry+' / 10',bar)
  }else{
    for(const choice of entry){
      const food=document.createElement('div')
      food.textContent=snacks[Number(choice)]
      root.append(food)
    }
  }
}
