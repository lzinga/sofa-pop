import { menu, type MenuPage } from '../../core/menu/menu'
import { Button, Screen } from '../../core/menu/parts'
import { openRoom } from '../../core/Session'
import { soundtrack } from '../sound'
import { LivingRoom, roomArt } from './LivingRoom'
import { settings } from './Settings'

const help = () => menu.message('How to play','Pick a game on the TV. Everyone scans the QR code with their phone and chooses a character. Start the round and the TV will show you the rules.')

export const home:MenuPage = {
  id:'home',label:'Sofa Pop!',files:() => roomArt,
  enter:() => openRoom()?.close(),
  view:() => <Screen class="home" label="Sofa Pop!  Host a party, How to play, Settings">
    <LivingRoom/>
    <Button class="printed gold host" icon="play" tone="launch" onClick={() => { soundtrack(); menu.go('shelf','wipe') }}>Host a party</Button>
    <Button class="printed help" icon="help" onClick={help}>How to play</Button>
    <Button class="printed settings" icon="settings" onClick={settings}>Settings</Button>
  </Screen>
}
