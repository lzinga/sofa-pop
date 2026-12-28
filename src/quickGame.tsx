import type { ComponentChildren } from 'preact'
import { Backdrop } from '../core/backdrop'
import type { Track } from '../core/audio'
import type { ButtonSounds, RoundSounds } from '../core/feedback'
import type { LobbyGame } from '../core/game'
import { showGuide } from '../core/Guide'
import { Lobby, type LobbySpec } from '../core/menu/Lobby'
import { menu, type MenuPage } from '../core/menu/menu'
import { Button, Screen, Star, Title } from '../core/menu/parts'
import { spriteUrl } from '../core/spriteUpdates'
import { connection } from './connection'
import { settings } from './menu/Settings'
import { preview } from './preview'
import { countdown, announcer, duck, entrance, mute, roundEffect, score, scoredRound, soundtrack } from './sound'

/** What the buttons of a title screen do. */
export interface TitleActions { play():void; rules():void; leave():void }
export interface GameLook {
  /** The middle and the edge of the background. */
  colors:[string,string]
  sound?:{ title?:Track; lobby?:Track; buttons?:ButtonSounds; effects?:RoundSounds }
  /** A title screen of your own instead of the usual one. Style it in menu.scss. */
  title?:{ files:string[]; view(actions:TitleActions):ComponentChildren }
  /** Changes parts of the lobby, such as decor, poses or the title of the character picker. */
  lobby?:Partial<LobbySpec>
}

/** The title screen and the lobby of a game. Export the result as tv from scenes.ts. */
export function gamePages(game:LobbyGame,{colors,sound={},title,lobby}:GameLook):MenuPage[] {
  const {title:tune,lobby:table=tune,buttons,effects} = sound, cover = 'games/'+game.id+'/art/cover.webp'
  const leave = () => { soundtrack(); menu.go('shelf') }
  const actions:TitleActions = {
    play:() => menu.go(game.id+'-lobby','zoom'),
    rules:() => { showGuide(game,undefined,undefined,announcer) },
    leave
  }
  const spec:LobbySpec = {
    game,colors,connection,preview,poses:{cheer:{y:-65,angle:14}},cheer:'cheer',picker:'Pick a '+game.role,
    roundAudio:active=>scoredRound(active,game.id),duck,mute,voice:announcer,
    countdown:seconds=>countdown(seconds,effects),
    effect:event => roundEffect(event,effects),
    music:() => soundtrack(table),
    score:table && (state => score(table,state)),
    joined(actor) {
      if (table) score(table,{phase:'lobby',progress:0},true)
      entrance(game,game.cast[actor])
    },
    settings,leave,...lobby
  }
  return [{
    id:game.id,label:game.title,fallback:'shelf',sounds:buttons,files:() => title?.files ?? [cover],
    view:() => <Screen class="title" game={game.id} colors={title ? undefined : colors} back={leave} label={game.title+'. Play, How to play, Back to shelf'}>
      {title ? title.view(actions) : <>
        <Backdrop game={game} phase="title"/>
        <Title size={90} color={game.accent}>{game.title}</Title>
        <img class="cover" src={cover} alt=""/>
        <Star at={[550,270]} size={36}/><Star at={[1050,270]} size={36}/>
        <div class="choices" style={{'--accent':game.accent}}>
          <Button class="play" icon="play" tone="launch" onClick={actions.play}>Play</Button>
          <Button onClick={actions.rules}>How to play</Button>
          <Button tone="back" onClick={leave}>Back to shelf</Button>
        </div>
        <p>{game.minPlayers}–{game.maxPlayers} players   •   One phone each</p>
      </>}
    </Screen>,
    enter:() => soundtrack(tune)
  },{
    id:game.id+'-lobby',label:game.title+' lobby',fallback:game.id,sounds:buttons,
    files:() => [spriteUrl(game.id)],view:() => <Lobby {...spec}/>
  }]
}
