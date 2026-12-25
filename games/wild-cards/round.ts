import type {Ballot,RoundDefinition} from '../../core/round'
import {containsAddress} from '../../core/net/room'
import {prompts} from './prompts'

type Prompt=typeof prompts[number]
const shuffle=<T>(values:T[])=>{
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[values[i],values[j]]=[values[j],values[i]]
  }
  return values
}
let deck:Prompt[]=[]
// Keep the last full match away from the top when a new deck starts.
let recent:Prompt[]=[]
function deal(n:number,names:string[]){
  if(deck.length<n){
    const held=new Set([...recent,...deck])
    deck.push(...shuffle(prompts.filter(p=>!held.has(p))),...shuffle([...held]))
  }
  const hand=deck.splice(0,n)
  recent=[...recent,...hand].slice(-21)
  return hand.map(p=>({
    ...p,question:p.question.replace('{name}',()=>names[Math.floor(Math.random()*names.length)])
  }))
}
const limit=72
function decode(value?:string):string[]{
  if(!value || value.length>1000)return []
  try{
    const a=JSON.parse(value)
    if(Array.isArray(a) && a.length<=2 && a.every(s=>typeof s==='string' && s.length<=limit && !containsAddress(s) && !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s)))return a
  }catch{}
  return []
}
const rescue=['A goose with a clipboard','The last clean sock','A potato on jury duty','An emotional support pizza','Three raccoons in a trench coat','My other left foot','A very tiny marching band','A suspiciously warm egg','A haunted kazoo','A polite swarm of bees']
function add<K extends keyof HTMLElementTagNameMap>(root:HTMLElement,tag:K,text:string){
  const el=document.createElement(tag)
  el.textContent=text
  root.append(el)
  return el
}
function count(b:Ballot,seat:number){return [...b.votes.values()].filter(n=>n===seat).length}

function ballot(question:string,options:Ballot['options'],final:boolean,previous?:Ballot):Ballot{
  return {
    announcement:final?'final-vote':previous?'flip':'votes-open',
    question,options,seconds:final?25:12,excludeAuthors:!final,
    votes:new Map(),showResult:!final,
    render(root,r,reveal){
      root.className=final?'wild-final':'wild-pair'
      root.style.setProperty('--cols',String(final?Math.ceil(options.length/2):2))
      options.forEach(({text,seat},i)=>{
        const card=add(root,'section','')
        add(card,'i',String.fromCharCode(65+i))
        const answer=add(card,'span',text)
        if(text.length>42)answer.className='long'
        if(!reveal)return
        const tally=(b:Ballot)=>b.votes.size?count(b,seat)+' / '+b.votes.size:'No votes'
        add(card,'b',r.name(seat)+(r.timedOut.has(seat)?' · Auto':''))
        add(card,'small',previous?'First '+tally(previous)+'   •   Flip '+tally(this):tally(this)+(this.votes.size?' votes':''))
        const ahead=(b:Ballot)=>count(b,seat)>b.votes.size/2
        if(ahead(this) || previous && ahead(previous))card.classList.add('won')
      })
    }
  }
}

export const round:RoundDefinition={
  fewest:3,restoreDraft:true,
  create(players,turn,names){
    const stage=(turn-1)%3,final=stage===2,flip=stage===1
    const ring=shuffle([...players]),n=ring.length
    const questions=deal(final?1:n,ring.map(p=>names?.get(p) ?? 'your neighbour'))
    // Each edge is a contest. Its two endpoints get the same prompt in different slots.
    const hands=new Map(ring.map((seat,i)=>{
      const cards=final?[questions[0]]:[questions[i],questions[(i+n-1)%n]]
      return [seat,JSON.stringify(cards.map(({question,hint})=>({question,hint})))]
    }))
    return {
      title:['Open Mic','The Flip','The Big One'][stage],
      variant:['open','flip','final'][stage],
      seconds:final?35:60,
      brief:final?['One question for everyone.','One vote each. Split 200 points!']:
        flip?['Write two fresh answers.','After each vote, Flip swaps the question.','Same answers. New vote. 50 points each time!']:
        ['Answer both cards on your phone.','Two writers face off. Everyone else votes!'],
      recap:['Write your punchlines. Vote on everybody else’s cards!'],
      nudge:names=>names+', Flip is saving your spot!',
      coach:final?'One last punchline. Make it count!':'Two cards each. Keep your answers secret!',
      voteCoach:final?'Pick your favourite on your phone.':'Vote for the funniest card. Writers sit this one out!',
      question:final?questions[0].question:'Which answer wins?',
      reveal:'',suspense:'Round scores',
      prompt:seat=>hands.get(seat)!,
      ballots(r){
        const option=(seat:number,i:number)=>({seat,text:decode(r.entries.get(seat))[i]})
        if(final)return [ballot(questions[0].question,r.order.map(s=>option(s,0)),true)]
        return shuffle(ring.map((_,i)=>i)).flatMap(i=>{
          const options=shuffle([option(ring[i],0),option(ring[(i+1)%n],1)])
          const a=ballot(questions[i].question,options,false)
          if(!flip)return [a]
          a.showResult=false
          return [a,ballot('Flip! '+questions[i].flip,options,false,a)]
        })
      },
      score(seat,r){
        const pool=final?200:flip?50:100
        return Math.round(r.ballots.reduce((sum,b)=>sum+pool*count(b,seat)/(b.votes.size || 1),0))
      }
    }
  },
  validDraft:value=>decode(value).length>0,
  valid(value,prompt){
    const cards=decode(value)
    return cards.length===JSON.parse(prompt).length && cards.every(s=>!!s.trim())
  },
  timeout(prompt,_,draft){
    const a=decode(draft),fallback=shuffle([...rescue])
    return JSON.stringify(JSON.parse(prompt).map((_:unknown,i:number)=>a[i]?.trim() || fallback[i]))
  },
  timeoutMessage:'Time! Flip saved your cards and filled any gaps.',
  compose(root,prompt,submit,_,draft,_role,saved){
    const cards:Pick<Prompt,'question'|'hint'>[]=JSON.parse(prompt)
    const values=decode(saved)
    let index=values[0]?.trim() && cards.length>1?1:0
    function show(){
      root.replaceChildren()
      const {question,hint}=cards[index]
      add(root,'strong','Card '+(index+1)+' of '+cards.length)
      const label=add(root,'label',question)
      label.htmlFor='wild-answer'
      const field=add(root,'textarea','')
      field.id=label.htmlFor
      field.rows=3
      field.maxLength=limit
      field.placeholder='Your punchline…'
      field.value=values[index] ?? ''
      const warning=add(root,'div','')
      warning.setAttribute('role','alert')
      const help=add(root,'details','')
      add(help,'summary','Need a hint?')
      add(help,'p',hint)
      const last=index===cards.length-1
      const send=add(root,'button',last?'Send '+(cards.length===1?'card':'both cards'):'Next card →')
      send.dataset.send=''
      send.disabled=!field.value.trim()
      field.oninput=()=>{
        values[index]=field.value.replace(/[\u202a-\u202e\u2066-\u2069]/gi,'').replace(/[\r\n\t]+/g,' ')
        warning.textContent=containsAddress(values[index])?'Leave out network addresses.':''
        if(warning.textContent)values[index]=''
        send.disabled=!values[index].trim()
        draft?.(JSON.stringify(values))
      }
      send.onclick=()=>{
        if(last)submit(JSON.stringify(values.map(s=>s.trim())))
        else {index++;show()}
      }
      if(index)add(root,'button','← Edit first card').onclick=()=>{index--;show()}
    }
    show()
  },
  card(root,entry){
    for(const line of decode(entry))add(root,'div',line)
  }
}
