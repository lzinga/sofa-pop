import { containsAddress, graphemes } from '../net/room'
import { defineStep, showQuestion, type Question } from './step'

/** The text as the TV stores it, '' when blank or null when it cannot be used. */
export function tidy(value:unknown,limit:number):string|null {
  if(typeof value!=='string' || value.length>limit*8+100) return null
  const clean=value.normalize('NFC').replace(/[\s\u0000-\u001F\u007f-\u009F]+/gu,' ')
    .replace(/[\u202A-\u202E\u2066-\u2069]/gu,'').trim()
  return graphemes(clean).length>limit || containsAddress(clean)?null:clean
}

/** A short typed answer on one line. Whatever was typed counts when the time runs out. */
export function textStep({seconds,limit,placeholder='Your answer',button='Send',timeout}:
  {seconds:number; limit:number; placeholder?:string; button?:string; timeout?:()=>string}) {
  return defineStep<Question,string>({
    seconds,timeout,resume:true,
    valid:(answer):answer is string=>!!answer && tidy(answer,limit)===answer,
    phone(root,prompt,submit,draft,saved) {
      const label=showQuestion(root,prompt)
      label.id='stepQuestion'
      const form=document.createElement('form'), field=document.createElement('input')
      const room=document.createElement('output'), send=document.createElement('button')
      field.placeholder=placeholder
      field.setAttribute('aria-labelledby',label.id)
      field.autocomplete='off'
      field.enterKeyHint='send'
      send.textContent=button
      send.disabled=true
      form.append(field,room,send)
      field.oninput=()=>{
        const text=tidy(field.value,limit), left=limit-graphemes(field.value.trim()).length
        // Only shows up when space is running out.
        room.value=left<0?-left+' too many':text===null?'No web addresses, please.':left<=8?left+' left':''
        send.disabled=!text
        if(text) draft(text)
      }
      form.onsubmit=e=>{
        e.preventDefault()
        const text=tidy(field.value,limit)
        if(text) submit(text)
      }
      root.append(form)
      if(saved){
        field.value=saved
        send.disabled=false
      }
    },
    card(root,answer) { root.textContent='“'+answer+'”' }
  })
}
