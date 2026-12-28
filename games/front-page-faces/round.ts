import { unseen } from '../../core/unseen'
import { ballotStep } from '../../core/steps/ballot'
import { favourite } from '../../core/steps/favourite'
import { defineRound } from '../../core/steps/step'
import { lastEdition } from './entry'
import { credits } from './credits'
import { clearPrints, faceStep } from './face'
import { prompts } from './prompts'
import { forgetFaces } from './studio'

const face = faceStep(90)
const vote = ballotStep({seconds:25,letters:false})
export const dealPrompt = unseen('front-page-faces',prompts)

const consent = '💛 Only use pictures of people who are happy to be on TV.'
const news = [
  ['📰 New story! Pull the face that fits.','🎈 Try holding your finger still with Grow, Shrink or Swirl.'],
  ['📰 Stop the presses! We need another face.','👑 Stickers can be dragged, turned and stretched.']
]

export const round = defineRound({
  steps:{face,vote},
  timeoutMessage:'Time’s up! An emoji took your place. Your photo stayed private.',
  credits,
  // The photos of a match live in memory only. The winners stay for the credits, and nothing outlives those.
  cleanup() {
    forgetFaces()
    clearPrints()
  },
  deal({turn}) {
    const question = dealPrompt(), edition = (turn-1)%lastEdition+1
    if (edition === 1) clearPrints()
    const made = face.ask({question,edition},{
      label:'Create',aloud:question,
      coach:'Hold to grow, shrink or swirl • Camera trouble? Try Gallery • Time’s up? We pick an emoji.',
      aside:late => late ? 'Still editing: '+late+'. Ask the host for extra time.' : 'No peeking at other phones!'
    })
    const best = favourite(made,vote,'Which face belongs on the front page?',{
      title:'Which face belongs on the front page?',coach:question,
      cards:{anonymous:'Edition',playing:'Front page'}
    })
    return {
      title:question,
      brief:turn === 1 ? [
        '🤳 Take a selfie, pick a photo or borrow a famous face.',
        '🫠 Then stretch it, swirl it, draw on it and dress it up!',
        consent
      ] : edition === lastEdition ? [
        '🗞️ Last edition! Start fresh, or rework one of your earlier faces.',
        '📱 Winning faces return in the credits. After that, every photo is gone.',
        consent
      ] : news[edition%2],
      recap:[consent,'⏰ Out of time? We’ll use an emoji. Only you can send your photo.'],
      play:[made,best.vote],
      ...best.rules,
      encore:true,
      suspense:'And the front page goes to…',
      footnote:'In today’s news: '+question
    }
  }
})
