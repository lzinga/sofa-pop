import { useState } from 'preact/hooks'
import { shuffle } from '../../core/deck'
import { defineStep } from '../../core/steps/step'
import { tidy } from '../../core/steps/text'
import { card, screen } from '../../core/view'

const limit=72
const rescue=['A goose with a clipboard','The last clean sock','A potato on jury duty','An emotional support pizza','Three raccoons in a trench coat','My other left foot','A very tiny marching band','A suspiciously warm egg','A haunted kazoo','A polite swarm of bees']
/** Lines Flip writes for people who did not. */
export const spares=()=>shuffle(rescue)

/** Each card has its own question and a hint. The answer is one line per card. */
export interface Hand { cards:{question:string; hint:string}[] }
const lines=(value:unknown,{cards}:Hand):value is string[]=>
  Array.isArray(value) && value.length===cards.length && value.every(line=>line==='' || tidy(line,limit)===line)

export const cardsStep=(seconds:number)=>defineStep<Hand,string[]>({
  seconds,resume:true,
  valid:(answer,hand):answer is string[]=>lines(answer,hand) && answer.every(Boolean),
  partial:lines,
  timeout({cards},draft=[]) {
    const spare=spares()
    return cards.map((_,i)=>draft[i] || spare[i])
  },
  sample:({cards},_,texts)=>cards.map((_,i)=>texts.map(text=>text+' '+(i+1)).find(text=>tidy(text,limit)===text)!),
  phone:screen(({prompt:{cards},submit,draft,saved})=>{
    const [texts,setTexts]=useState(()=>cards.map((_,i)=>saved?.[i] ?? ''))
    // After a reload, go on where the player was.
    const [at,setAt]=useState(texts[0] && cards.length>1?1:0)
    const {question,hint}=cards[at], clean=texts.map(text=>tidy(text,limit)), last=at===cards.length-1
    function write(text:string){
      const next=texts.map((old,i)=>i===at?text:old)
      setTexts(next)
      draft(next.map(text=>tidy(text,limit) ?? ''))
    }
    return <>
      <strong>Card {at+1} of {cards.length}</strong>
      <label for="punchline">{question}</label>
      <textarea id="punchline" rows={3} maxLength={limit} placeholder="Your punchline…" value={texts[at]}
        onInput={e=>write(e.currentTarget.value)}/>
      <div role="alert">{clean[at]===null && 'No web addresses, please.'}</div>
      <details key={at}>
        <summary>Need a hint?</summary>
        <p>{hint}</p>
      </details>
      <button type="button" data-send="" disabled={!clean[at]}
        onClick={()=>last?submit(clean as string[]):setAt(at+1)}>
        {!last?'Next card →':cards.length===1?'Send card':'Send both cards'}
      </button>
      {at>0 && <button type="button" class="plain" onClick={()=>setAt(at-1)}>← Edit first card</button>}
    </>
  }),
  card:card(answer=>answer.map(line=><div>{line}</div>))
})
