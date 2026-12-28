export { buttons } from './buttons'
import { effects as base, voice } from './round'
// Play the first cat's actual submission in the studio.
export const effects={...base,...voice(0)}
