import { unseen } from '../../core/unseen'
import { defineCredits } from '../../core/steps/step'
import { articles, jobs } from './articles'
import type { FrontPage } from './entry'
import { Photo } from './face'

interface Story { question:string; winners:(FrontPage & {name:string})[] }
const nextArticle = unseen('front-page-faces.articles',articles), nextJob = unseen('front-page-faces.jobs',jobs)
const list = (names:string[]) => names.length < 3 ? names.join(' and ') : names.length < 5 ? names.slice(0,-1).join(', ')+' and '+names.at(-1) :
  names.slice(0,3).join(', ')+' and '+(names.length-3)+' more'

const Masthead = ({left,right}:{left:string; right:string}) => <header>
  <span>{left}</span><b>The Sofa Times</b><span>{right}</span>
</header>

/** The final edition: every winning picture with a story of its own, then the people behind the paper. */
export const credits = defineCredits<Story>({
  title:'The final edition',seconds:10,
  keep(round) {
    const {gallery,title} = round.rules, points = round.points(), high = Math.max(...points.values()), faces = round.answers<FrontPage>(gallery!)
    return {question:title,winners:high > 0 ? [...points].filter(([seat,earned]) => earned === high && faces.has(seat)).map(([seat]) =>
      ({...faces.get(seat)!,name:round.seated.find(p => p.number === seat)!.name})) : []}
  },
  pages(stories,people) {
    const printed = stories.filter(story => story.winners.length), quiet = stories.filter(story => !story.winners.length)
    return [...printed.map(({question,winners},i) => {
      // More faces than this would be stamps.
      const names = winners.map(winner => winner.name)
      const shown = winners.slice(0,4), quote = winners.length === 1 && winners[0].quote
      return <section class="gazette story" key={i}>
        <Masthead left={'Page '+(i+1)} right="Final edition"/>
        <div class={'photos of'+shown.length}>{shown.map(({face},n) => <Photo key={n} face={face}/>)}</div>
        <div class="text">
          <h2>{question}</h2>
          <i>Starring {list(names)}</i>
          {quote && <q>{quote}</q>}
          <p>{nextArticle().replace('{name}',() => names.length > 1 ? 'the Sofa Squad' : names[0]).replace(/^t/,'T')}</p>
        </div>
      </section>
    }),<section class="gazette staff" key="staff">
      <Masthead left="Last page" right="Price: one snack"/>
      <h2>The people behind the news</h2>
      <ol class={people.length > 5 ? '' : 'few'} style={{'--cols':people.length > 5 ? Math.ceil(people.length/2) : people.length}}>
        {people.map(({seat,name,place,portrait},i) => <li key={seat} class={place === 1 ? 'chief' : ''} style={{'--n':i}}>
          {portrait}<b>{name}</b><small>{place === 1 ? 'Editor in chief' : nextJob()}</small>
        </li>)}
      </ol>
      <footer>{quiet.length ? 'Still no winner: “'+quiet[0].question+'”. Our reporters are asleep.' : 'No socks were harmed in the making of this newspaper.'}</footer>
    </section>]
  }
})
