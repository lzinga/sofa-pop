import type { Step } from '../core/steps/step'

/** An answer the step accepts, worked out from what the phone was asked. texts are tried in order. */
export function sample(step:Step,prompt:any,seat:number,texts=['Sample '+seat]):unknown {
  const tries=[step.sample?.(prompt,seat),prompt?.options?.find((_:string,i:number)=>i!==prompt.mine && i%2===seat%2),
    ...prompt?.options ?? [],prompt?.entries?.[0]?.seat,step.timeout?.(prompt),...texts]
  const good=tries.find(a=>a!==undefined && step.valid(a,prompt))
  if(good===undefined) throw Error('Add sample() to the step that asks: '+JSON.stringify(prompt))
  return good
}
